"use client";

import React, { useMemo, useState } from "react";

function encodeBytesToRleHex(data: Uint8Array, minRunLength = 3): string {
  if (data.length === 0) return "";

  const parts: string[] = [];
  let i = 0;

  while (i < data.length) {
    const current = data[i];
    let runLen = 1;

    while (i + runLen < data.length && data[i + runLen] === current) {
      runLen++;
    }

    const hexByte = current.toString(16).toUpperCase().padStart(2, "0");

    if (runLen >= minRunLength) {
      parts.push(`${hexByte}*${runLen}`);
    } else {
      for (let k = 0; k < runLen; k++) {
        parts.push(hexByte);
      }
    }

    i += runLen;
  }

  return parts.join("");
}

function parseHexTextToBytes(rawHex: string): {
  bytes: Uint8Array;
  ignoredChars: number;
  droppedTrailingNibble: boolean;
} {
  const cleaned = rawHex.replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
  const ignoredChars = rawHex.length - cleaned.length;
  const hasOddNibble = cleaned.length % 2 === 1;
  const evenLen = hasOddNibble ? cleaned.length - 1 : cleaned.length;

  const bytes = new Uint8Array(evenLen / 2);
  for (let i = 0, outIdx = 0; i < evenLen; i += 2, outIdx++) {
    const hi = parseInt(cleaned[i], 16);
    const lo = parseInt(cleaned[i + 1], 16);
    bytes[outIdx] = (hi << 4) | lo;
  }

  return {
    bytes,
    ignoredChars,
    droppedTrailingNibble: hasOddNibble,
  };
}

export default function RleHexConverterPage() {
  const [inputMode, setInputMode] = useState<"file" | "hex">("file");
  const [hexInput, setHexInput] = useState("FAEB3C00000000FF");
  const [minRunLength, setMinRunLength] = useState<number>(3);
  const [offsetBytes, setOffsetBytes] = useState<number>(0);
  const [limitBytes, setLimitBytes] = useState<number>(0); // 0 = 末尾まで
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    setFileBytes(new Uint8Array(buf));
    setFileName(file.name);
    setCopied(false);
  };

  const result = useMemo(() => {
    const safeMinRun = Number.isFinite(minRunLength) && minRunLength >= 2 ? Math.floor(minRunLength) : 3;
    const safeOffset = Number.isFinite(offsetBytes) && offsetBytes >= 0 ? Math.floor(offsetBytes) : 0;
    const safeLimit = Number.isFinite(limitBytes) && limitBytes > 0 ? Math.floor(limitBytes) : 0;

    let sourceBytes: Uint8Array;
    let ignoredChars = 0;
    let droppedTrailingNibble = false;

    if (inputMode === "file") {
      sourceBytes = fileBytes ?? new Uint8Array(0);
    } else {
      const parsed = parseHexTextToBytes(hexInput);
      sourceBytes = parsed.bytes;
      ignoredChars = parsed.ignoredChars;
      droppedTrailingNibble = parsed.droppedTrailingNibble;
    }

    const start = Math.min(safeOffset, sourceBytes.length);
    const end = safeLimit > 0 ? Math.min(start + safeLimit, sourceBytes.length) : sourceBytes.length;
    const sliced = sourceBytes.slice(start, end);

    const rle = encodeBytesToRleHex(sliced, safeMinRun);
    const rawHexLen = sliced.length * 2;
    const savedChars = Math.max(0, rawHexLen - rle.length);

    return {
      rle,
      totalSourceBytes: sourceBytes.length,
      slicedBytes: sliced.length,
      rawHexLen,
      rleLen: rle.length,
      savedChars,
      ignoredChars,
      droppedTrailingNibble,
    };
  }, [inputMode, hexInput, fileBytes, minRunLength, offsetBytes, limitBytes]);

  const handleCopy = async () => {
    if (!result.rle) return;
    await navigator.clipboard.writeText(result.rle);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([result.rle], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const base = fileName ? fileName.replace(/\.[^/.]+$/, "") : "rle_output";
    a.href = url;
    a.download = `${base}.rle.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-amber-50 p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="border-b border-red-700/60 pb-4">
          <h1 className="text-2xl font-bold text-amber-300">
            RLE 16進エンコーダ（PC-98 / Scratch 向け）
          </h1>
          <p className="text-sm text-neutral-300 mt-1">
            3回以上続く同一バイトを <code className="text-amber-300">HH*N</code> 形式に圧縮し、Scratch 側の展開ロジック向けに整えます。
          </p>
        </header>

        <section className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setInputMode("file")}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                inputMode === "file"
                  ? "bg-red-600 text-amber-100"
                  : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
              }`}
            >
              ファイルから読込（HDI / BIN / TXT）
            </button>
            <button
              type="button"
              onClick={() => setInputMode("hex")}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                inputMode === "hex"
                  ? "bg-red-600 text-amber-100"
                  : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
              }`}
            >
              16進テキスト入力
            </button>
          </div>

          {inputMode === "file" ? (
            <div className="space-y-2">
              <input
                type="file"
                onChange={handleFileChange}
                className="block w-full text-sm text-neutral-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-amber-400 file:text-neutral-950 file:font-semibold hover:file:bg-amber-300"
              />
              {fileName && (
                <p className="text-xs text-amber-200/80">
                  選択中: {fileName}（{result.totalSourceBytes.toLocaleString()} bytes）
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs text-neutral-300">
                16進文字列（空白・改行は自動除去）
              </label>
              <textarea
                rows={4}
                value={hexInput}
                onChange={(e) => {
                  setHexInput(e.target.value);
                  setCopied(false);
                }}
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 p-3 font-mono text-xs text-amber-100 focus:outline-none focus:border-amber-400"
              />
              {(result.ignoredChars > 0 || result.droppedTrailingNibble) && (
                <p className="text-xs text-amber-300">
                  ※ 非16進文字 {result.ignoredChars} 文字を除外
                  {result.droppedTrailingNibble ? "／末尾の奇数1桁を破棄" : ""}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs text-neutral-300 mb-1">
                最小連続回数（既定: 3）
              </label>
              <input
                type="number"
                min={2}
                value={minRunLength}
                onChange={(e) => setMinRunLength(Number(e.target.value))}
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-amber-100"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300 mb-1">
                開始オフセット（bytes）
              </label>
              <input
                type="number"
                min={0}
                value={offsetBytes}
                onChange={(e) => setOffsetBytes(Number(e.target.value))}
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-amber-100"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300 mb-1">
                切り出し長（0 = 末尾まで）
              </label>
              <input
                type="number"
                min={0}
                value={limitBytes}
                onChange={(e) => setLimitBytes(Number(e.target.value))}
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-amber-100"
              />
            </div>
          </div>
        </section>

        <section className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300">
            <div className="flex flex-wrap gap-4">
              <span>対象バイト数: <strong className="text-amber-200">{result.slicedBytes.toLocaleString()}</strong></span>
              <span>生HEX長: <strong className="text-amber-200">{result.rawHexLen.toLocaleString()}</strong></span>
              <span>RLE長: <strong className="text-amber-300">{result.rleLen.toLocaleString()}</strong></span>
              <span>削減文字数: <strong className="text-emerald-300">-{result.savedChars.toLocaleString()}</strong></span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-neutral-950 text-xs font-bold hover:bg-amber-300"
              >
                {copied ? "コピー済" : "RLEをコピー"}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-amber-100 text-xs font-bold hover:bg-red-500"
              >
                .rle.txt 保存
              </button>
            </div>
          </div>

          <textarea
            readOnly
            rows={6}
            value={result.rle}
            placeholder="変換結果がここに表示されます"
            className="w-full rounded-lg bg-neutral-950 border border-neutral-700 p-3 font-mono text-xs text-amber-100 focus:outline-none"
          />
        </section>
      </div>
    </main>
  );
}
