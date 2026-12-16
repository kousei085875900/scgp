
"use client";

import React, { useMemo, useState } from "react";

type GlyphEntry = {
  index: number;
  hexCode: string;
  spacedInts: string;
  bytes: number[];
};

function parseGlyphs(
  buffer: ArrayBuffer,
  bytesPerGlyph: number,
  headerSkip: number
): GlyphEntry[] {
  const safeBytesPerGlyph = Math.max(1, Math.floor(bytesPerGlyph));
  const safeSkip = Math.max(0, Math.min(buffer.byteLength, Math.floor(headerSkip)));
  const view = new Uint8Array(buffer, safeSkip);
  const glyphCount = Math.floor(view.length / safeBytesPerGlyph);

  const result: GlyphEntry[] = [];
  for (let g = 0; g < glyphCount; g++) {
    const start = g * safeBytesPerGlyph;
    const slice = view.subarray(start, start + safeBytesPerGlyph);
    const bytes = Array.from(slice);
    result.push({
      index: g,
      hexCode: `0x${g.toString(16).toUpperCase().padStart(2, "0")}`,
      spacedInts: bytes.join(" "),
      bytes,
    });
  }
  return result;
}

export default function FontConverterPage() {
  const [fileName, setFileName] = useState<string>("未選択");
  const [rawBuffer, setRawBuffer] = useState<ArrayBuffer | null>(null);
  const [bytesPerGlyph, setBytesPerGlyph] = useState<number>(16); // ANK16 (8x16) = 16 bytes
  const [headerSkip, setHeaderSkip] = useState<number>(0);
  const [previewGlyphWidth, setPreviewGlyphWidth] = useState<number>(8);
  const [previewLimit, setPreviewLimit] = useState<number>(128);
  const [selectedIndex, setSelectedIndex] = useState<number>(0x41); // 'A'
  const [copied, setCopied] = useState<boolean>(false);

  const glyphs = useMemo(() => {
    if (!rawBuffer) return [];
    return parseGlyphs(rawBuffer, bytesPerGlyph, headerSkip);
  }, [rawBuffer, bytesPerGlyph, headerSkip]);

  const joinedText = useMemo(() => {
    return glyphs.map((g) => g.spacedInts).join("\n");
  }, [glyphs]);

  const jsonPayload = useMemo(() => {
    return JSON.stringify(
      {
        sourceFile: fileName,
        bytesPerGlyph,
        headerSkip,
        glyphCount: glyphs.length,
        font_glyphs: glyphs.map((g) => g.spacedInts),
      },
      null,
      2
    );
  }, [fileName, bytesPerGlyph, headerSkip, glyphs]);

  const selectedGlyph = useMemo(() => {
    return glyphs.find((g) => g.index === selectedIndex) ?? glyphs[0] ?? null;
  }, [glyphs, selectedIndex]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    setFileName(file.name);
    setRawBuffer(buf);
    setSelectedIndex(0x41 < Math.floor((buf.byteLength - headerSkip) / Math.max(1, bytesPerGlyph)) ? 0x41 : 0);
    setCopied(false);
  };

  const handleCopySpacedLines = async () => {
    if (!joinedText) return;
    await navigator.clipboard.writeText(joinedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = (content: string, downloadName: string, mime: string) => {
    if (!content) return;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderBitmapMatrix = (glyph: GlyphEntry) => {
    const w = Math.max(1, Math.min(32, previewGlyphWidth));
    const rows: boolean[][] = [];

    for (let i = 0; i < glyph.bytes.length; i++) {
      const val = glyph.bytes[i];
      const bits: boolean[] = [];
      for (let bit = 0; bit < w; bit++) {
        // MSB first (左端が最上位ビット)
        const mask = 1 << (7 - bit);
        bits.push(bit < 8 ? (val & mask) !== 0 : false);
      }
      rows.push(bits);
    }

    return (
      <div className="inline-block border border-neutral-700 bg-black p-2">
        {rows.map((row, rIdx) => (
          <div key={rIdx} className="flex leading-none">
            {row.map((on, cIdx) => (
              <span
                key={cIdx}
                className={`inline-block h-3 w-3 ${
                  on ? "bg-emerald-400" : "bg-neutral-950"
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="border-b border-neutral-800 pb-4">
          <h1 className="text-xl font-bold tracking-tight">
            .fnt → スペース区切り整数配列 変換ツール
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            フォントバイナリを1文字ごとのスペース区切り整数列（1要素＝1文字）へ変換します。
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-4 gap-4 rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
          <div className="md:col-span-2">
            <label className="block text-xs text-neutral-400 mb-1">
              .fnt ファイル選択（選択中: {fileName}）
            </label>
            <input
              type="file"
              accept=".fnt,.bin,.rom,*"
              onChange={handleFileChange}
              className="block w-full text-sm text-neutral-300 file:mr-3 file:rounded file:border-0 file:bg-emerald-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              1文字のバイト数（ANK16 = 16）
            </label>
            <input
              type="number"
              min={1}
              value={bytesPerGlyph}
              onChange={(e) => setBytesPerGlyph(Number(e.target.value) || 16)}
              className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              先頭スキップバイト数（ヘッダ等）
            </label>
            <input
              type="number"
              min={0}
              value={headerSkip}
              onChange={(e) => setHeaderSkip(Number(e.target.value) || 0)}
              className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              プレビュー文字幅（px）
            </label>
            <input
              type="number"
              min={1}
              max={8}
              value={previewGlyphWidth}
              onChange={(e) => setPreviewGlyphWidth(Number(e.target.value) || 8)}
              className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              グリフ一覧表示数
            </label>
            <input
              type="number"
              min={16}
              max={4096}
              value={previewLimit}
              onChange={(e) => setPreviewLimit(Number(e.target.value) || 128)}
              className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-sm"
            />
          </div>

          <div className="md:col-span-2 flex flex-wrap items-end gap-2">
            <button
              type="button"
              onClick={handleCopySpacedLines}
              disabled={!joinedText}
              className="rounded bg-neutral-800 px-3 py-2 text-xs font-medium hover:bg-neutral-700 disabled:opacity-40"
            >
              {copied ? "コピー済み" : "全行をコピー（1行＝1文字）"}
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownload(joinedText, `${fileName}_glyphs.txt`, "text/plain;charset=utf-8")
              }
              disabled={!joinedText}
              className="rounded bg-neutral-800 px-3 py-2 text-xs font-medium hover:bg-neutral-700 disabled:opacity-40"
            >
              .txt 出力
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownload(jsonPayload, `${fileName}_font_glyphs.json`, "application/json")
              }
              disabled={!jsonPayload || glyphs.length === 0}
              className="rounded bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              font_glyphs.json 出力
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">
                変換結果（文字数: {glyphs.length}）
              </h2>
              <span className="text-xs text-neutral-400">
                クリックでプレビュー切替
              </span>
            </div>

            {glyphs.length === 0 ? (
              <p className="text-sm text-neutral-500 py-8 text-center">
                .fnt ファイルを読み込むと1文字ごとのスペース区切り整数配列が表示されます。
              </p>
            ) : (
              <div className="max-h-[420px] overflow-auto space-y-1 font-mono text-xs">
                {glyphs.slice(0, previewLimit).map((g) => (
                  <button
                    key={g.index}
                    type="button"
                    onClick={() => setSelectedIndex(g.index)}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-start gap-3 transition ${
                      selectedGlyph?.index === g.index
                        ? "bg-emerald-950/80 border border-emerald-700/60"
                        : "hover:bg-neutral-800/70 border border-transparent"
                    }`}
                  >
                    <span className="text-neutral-400 shrink-0">
                      #{g.index} ({g.hexCode})
                    </span>
                    <span className="text-emerald-300 break-all">
                      {g.spacedInts}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4 space-y-4">
            <h2 className="text-sm font-semibold">グリフ確認</h2>
            {selectedGlyph ? (
              <>
                <div className="text-xs text-neutral-300 space-y-1">
                  <div>インデックス: {selectedGlyph.index}（{selectedGlyph.hexCode}）</div>
                  <div>バイト長: {selectedGlyph.bytes.length} bytes</div>
                </div>
                <div>{renderBitmapMatrix(selectedGlyph)}</div>
                <div>
                  <div className="text-xs text-neutral-400 mb-1">スペース区切り配列</div>
                  <textarea
                    readOnly
                    value={selectedGlyph.spacedInts}
                    rows={4}
                    className="w-full rounded border border-neutral-800 bg-neutral-950 p-2 font-mono text-xs text-neutral-200"
                  />
                </div>
              </>
            ) : (
              <p className="text-xs text-neutral-500">未選択</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
