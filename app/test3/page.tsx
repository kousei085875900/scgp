"use client";

import React, { useState } from "react";

type OutputMode = "INT_RAW" | "INT_RLE";
type SourceType = "FILE" | "HEX_TEXT";

interface ResultData {
  label: string;
  byteCount: number;
  lineCount: number;
  overLimit: boolean;
  fullText: string;
  previewText: string;
}

export default function IntArrayGeneratorPage() {
  const [sourceType, setSourceType] = useState<SourceType>("FILE");
  const [mode, setMode] = useState<OutputMode>("INT_RAW");
  const [stripHdiHeader, setStripHdiHeader] = useState<boolean>(false);
  const [hdiHeaderSize, setHdiHeaderSize] = useState<number>(4096);
  const [hexInput, setHexInput] = useState<string>("B8 FF 00 BB 00 00 B2 00 B4 11 CD 18 F4");
  const [result, setResult] = useState<ResultData | null>(null);
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const SCRATCH_LIST_LIMIT = 200000;

  const buildOutput = (bytes: Uint8Array, label: string): ResultData => {
    const lines: string[] = [];

    if (mode === "INT_RAW") {
      for (let i = 0; i < bytes.length; i++) {
        lines.push(bytes[i].toString());
      }
    } else {
      // INT_RLE: 奇数行=反復回数, 偶数行=バイト値(0..255)
      let i = 0;
      while (i < bytes.length) {
        const val = bytes[i];
        let count = 1;
        while (i + count < bytes.length && bytes[i + count] === val) {
          count++;
        }
        lines.push(count.toString());
        lines.push(val.toString());
        i += count;
      }
    }

    const fullText = lines.join("\n");
    const previewLines = lines.slice(0, 40);
    const previewText =
      previewLines.join("\n") +
      (lines.length > 40 ? `\n... (全 ${lines.length.toLocaleString()} 行)` : "");

    return {
      label,
      byteCount: bytes.length,
      lineCount: lines.length,
      overLimit: lines.length > SCRATCH_LIST_LIMIT,
      fullText,
      previewText,
    };
  };

  const triggerDownload = (data: ResultData) => {
    const baseName = data.label.replace(/\.[^/.]+$/, "") || "int_array";
    const suffix = mode === "INT_RAW" ? "_raw_ints.txt" : "_rle_ints.txt";
    const blob = new Blob([data.fullText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName}${suffix}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    setCopied(false);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      let bytes = new Uint8Array(buffer);

      if (stripHdiHeader && hdiHeaderSize > 0) {
        if (bytes.length <= hdiHeaderSize) {
          setError(
            `ファイルサイズ (${bytes.length} B) がヘッダ長 (${hdiHeaderSize} B) 以下です。`
          );
          return;
        }
        bytes = bytes.slice(hdiHeaderSize);
      }

      const generated = buildOutput(bytes, file.name);
      setResult(generated);
      triggerDownload(generated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ファイル変換中にエラーが発生しました。");
    }
  };

  const handleConvertHexText = () => {
    setError("");
    setCopied(false);

    // 空白・改行・カンマ・0xプレフィックスを除去して16進文字列化
    const cleaned = hexInput
      .replace(/0x/gi, "")
      .replace(/[\s,;:_-]+/g, "")
      .toUpperCase();

    if (cleaned.length === 0) {
      setError("HEX文字列を入力してください。");
      return;
    }
    if (!/^[0-9A-F]+$/.test(cleaned)) {
      setError("16進数（0-9, A-F）以外の文字が含まれています。");
      return;
    }
    if (cleaned.length % 2 !== 0) {
      setError(`HEXの文字数が奇数（${cleaned.length}文字）です。2桁（1バイト）単位にしてください。`);
      return;
    }

    const byteLen = cleaned.length / 2;
    const bytes = new Uint8Array(byteLen);
    for (let i = 0; i < byteLen; i++) {
      bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
    }

    const generated = buildOutput(bytes, "hex_snippet");
    setResult(generated);
  };

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 p-6 md:p-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="border-b border-neutral-800 pb-4">
          <h1 className="text-xl font-bold tracking-tight">
            Scratch / TurboWarp 整数配列 (.txt) ジェネレータ
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            バイナリファイルまたはHEX文字列から、リストインポート用の10進整数配列を生成します
          </p>
        </header>

        {/* 出力形式選択 */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 space-y-4">
          <div className="text-sm font-medium text-neutral-300">1. 出力配列フォーマット</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("INT_RAW")}
              className={`p-3 rounded-md border text-left transition ${
                mode === "INT_RAW"
                  ? "border-sky-500 bg-sky-950/40 text-sky-200"
                  : "border-neutral-700 bg-neutral-800/50 text-neutral-300 hover:border-neutral-600"
              }`}
            >
              <div className="font-semibold text-sm">INT_RAW（生整数配列 / hex_ints用）</div>
              <div className="text-xs text-neutral-400 mt-1">
                1行1バイト（0〜255）。そのまま整数配列→disk_bytes で読み込み可能
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode("INT_RLE")}
              className={`p-3 rounded-md border text-left transition ${
                mode === "INT_RLE"
                  ? "border-emerald-500 bg-emerald-950/40 text-emerald-200"
                  : "border-neutral-700 bg-neutral-800/50 text-neutral-300 hover:border-neutral-600"
              }`}
            >
              <div className="font-semibold text-sm">INT_RLE（RLE圧縮ペア / rle_ints用）</div>
              <div className="text-xs text-neutral-400 mt-1">
                奇数行=反復回数・偶数行=値。大容量イメージの圧縮向け
              </div>
            </button>
          </div>
        </section>

        {/* 入力ソース切替 */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-neutral-300">2. 入力ソース</div>
            <div className="inline-flex rounded-md bg-neutral-800 p-1 text-xs">
              <button
                type="button"
                onClick={() => setSourceType("FILE")}
                className={`px-3 py-1 rounded ${
                  sourceType === "FILE"
                    ? "bg-indigo-600 text-white font-medium"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                バイナリファイル
              </button>
              <button
                type="button"
                onClick={() => setSourceType("HEX_TEXT")}
                className={`px-3 py-1 rounded ${
                  sourceType === "HEX_TEXT"
                    ? "bg-indigo-600 text-white font-medium"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                HEXテキスト手入力
              </button>
            </div>
          </div>

          {sourceType === "FILE" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="inline-flex items-center gap-2 text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stripHdiHeader}
                    onChange={(e) => setStripHdiHeader(e.target.checked)}
                    className="rounded border-neutral-600 bg-neutral-800"
                  />
                  先頭HDIヘッダを除去してから出力
                </label>
                {stripHdiHeader && (
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-400">ヘッダ長(B):</span>
                    <input
                      type="number"
                      value={hdiHeaderSize}
                      onChange={(e) => setHdiHeaderSize(Number(e.target.value) || 0)}
                      className="w-28 px-2 py-1 rounded bg-neutral-800 border border-neutral-700 text-neutral-100"
                    />
                  </div>
                )}
              </div>

              <div className="border border-dashed border-neutral-700 rounded-lg p-6 text-center">
                <label className="block cursor-pointer">
                  <span className="inline-block px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white transition">
                    .hdi / .exe / .com / .bin を選択して変換
                  </span>
                  <input type="file" onChange={handleFileChange} className="hidden" />
                </label>
                <p className="text-xs text-neutral-400 mt-2">
                  選択すると即座に整数配列へ変換し、.txt を自動ダウンロードします
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={5}
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                placeholder="例: B8 FF 00 BB 00 00 F4（スペース・改行・0x・カンマ区切り対応）"
                className="w-full p-3 rounded bg-neutral-950 border border-neutral-700 font-mono text-xs text-neutral-100 focus:outline-none focus:border-indigo-500"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleConvertHexText}
                  className="px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white transition"
                >
                  HEXを整数配列に変換
                </button>
              </div>
            </div>
          )}
        </section>

        {/* エラー表示 */}
        {error && (
          <div className="p-3 rounded bg-red-950/60 border border-red-800 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* 出力結果 */}
        {result && (
          <section className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="space-x-4">
                <span>
                  <span className="text-neutral-400">入力: </span>
                  <span className="font-mono">{result.label}</span>
                </span>
                <span>
                  <span className="text-neutral-400">バイト数: </span>
                  <span className="font-mono">{result.byteCount.toLocaleString()} B</span>
                </span>
                <span>
                  <span className="text-neutral-400">出力要素数: </span>
                  <span
                    className={`font-mono font-bold ${
                      result.overLimit ? "text-amber-400" : "text-emerald-400"
                    }`}
                  >
                    {result.lineCount.toLocaleString()} 行
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs font-medium"
                >
                  {copied ? "コピー完了" : "全行コピー"}
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload(result)}
                  className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white"
                >
                  .txt ダウンロード
                </button>
              </div>
            </div>

            {result.overLimit && (
              <div className="p-3 rounded bg-amber-950/50 border border-amber-700 text-xs text-amber-200">
                警告: 要素数が Scratch 標準上限（200,000）を超えています。
                TurboWarp の「リストの制限を解除」を有効にしてからインポートしてください。
              </div>
            )}

            <div>
              <div className="text-xs text-neutral-400 mb-1">プレビュー（先頭40行）</div>
              <pre className="p-3 rounded bg-neutral-950 border border-neutral-800 text-xs font-mono text-neutral-300 overflow-x-auto max-h-60">
                {result.previewText}
              </pre>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
