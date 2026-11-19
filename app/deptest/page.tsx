'use client'

import React, { useState, useEffect } from 'react'

export default function DepTest() {
  const [repoUrl, setRepoUrl] = useState('')
  const [branch, setBranch] = useState('main')
  const [distPath, setDistPath] = useState('dist')
  const [envVars, setEnvVars] = useState('')
  const [showDetails, setShowDetails] = useState(false)

  // 実行状態とプレビュー用ステート
  const [isDeploying, setIsDeploying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [blobUrl, setBlobUrl] = useState<string | null>(null)

  // メモリリーク防止のため、古いBlob URLを破棄
  useEffect(() => {
    return () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl)
      }
    }
  }, [blobUrl])

  // .env形式の文字列をパースしてオブジェクト化
  const parseEnvVars = (rawEnv: string): Record<string, string> => {
    const result: Record<string, string> = {}
    rawEnv.split('\n').forEach((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) return
      const eqIndex = trimmed.indexOf('=')
      if (eqIndex > 0) {
        const key = trimmed.slice(0, eqIndex).trim()
        let val = trimmed.slice(eqIndex + 1).trim()
        // クォーテーションの除去
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1)
        }
        result[key] = val
      }
    })
    return result
  }

  const handleDeploy = async () => {
    setError(null)
    setIsDeploying(true)

    try {
      // 1. GitHub URLのバリデーションとオーナー/リポジトリ名の抽出
      const match = repoUrl.trim().match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git|\/)?$/)
      if (!match) {
        throw new Error('有効なGitHubリポジトリURLを入力してください（例: https://github.com/user/repo）')
      }

      const [, owner, repo] = match
      const targetBranch = branch.trim() || 'main'
      // 先頭と末尾のスラッシュを正規化
      const cleanDist = distPath.trim().replace(/^\/+|\/+$/g, '')
      const pathSegment = cleanDist ? `/${cleanDist}` : ''

      // 2. jsDelivr CDNのベースURL構築
      const cdnBaseUrl = `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${targetBranch}${pathSegment}/`
      const indexUrl = `${cdnBaseUrl}index.html`

      // 3. index.htmlの取得
      const res = await fetch(indexUrl, { cache: 'no-store' })
      if (!res.ok) {
        throw new Error(
          `成果物が見つかりません (HTTP ${res.status})。ブランチ名「${targetBranch}」や成果物パス「${cleanDist || 'ルート'}」に index.html が存在するか確認してください。`
        )
      }

      let html = await res.text()

      // 4. ダイナミック・アセット・ルーティング（ルート相対パスの置換 + <base>タグ注入）
      // src="/...", href="/...", content="/..." などの先頭スラッシュをCDN絶対パスへ置換（//から始まるプロトコル相対URLは除外）
      html = html.replace(
        /(src|href|content)=["']\/(?!\/)([^"']*)["']/gi,
        `$1="${cdnBaseUrl}$2"`
      )

      // 相対パス解決のための<base>タグ構築
      const baseTag = `<base href="${cdnBaseUrl}">`

      // 5. インメモリ環境変数インジェクション（最優先実行IIFE）
      const parsedEnv = parseEnvVars(envVars)
      const envScript = `
<script>
(function() {
  var envData = ${JSON.stringify(parsedEnv)};
  window.process = window.process || {};
  window.process.env = Object.assign({}, window.process.env || {}, envData);
})();
</script>`

      // <head>タグの直後に<base>と環境変数スクリプトをインジェクション
      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/(<head[^>]*>)/i, `$1\n${baseTag}\n${envScript}`)
      } else {
        html = `${baseTag}\n${envScript}\n${html}`
      }

      // 6. セキュア・サンドボックス用 Blob URL の生成とマウント
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      const nextBlobUrl = URL.createObjectURL(blob)

      if (blobUrl) {
        URL.revokeObjectURL(blobUrl)
      }
      setBlobUrl(nextBlobUrl)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'デプロイ処理中に予期せぬエラーが発生しました。')
    } finally {
      setIsDeploying(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto py-12 px-6 font-sans">
      {/* ヘッダー */}
      <h2 className="text-2xl sm:text-[26px] font-bold text-gray-950 mb-1 leading-tight">
        インメモリ・デプロイメント・ランタイム v7.0
      </h2>
      <p className="text-gray-500 text-xs sm:text-sm mb-6 leading-relaxed">
        GitHub上のビルド済み成果物を同一ページにマウントし、ルート相対パスを自動置換してシームレスに実行します。
      </p>

      {/* 入力エリア */}
      <div className="mb-5">
        <label className="block text-sm font-bold text-gray-900 mb-2">
          GitHub リポジトリ URL
        </label>
        <input
          type="text"
          placeholder="https://github.com/username/repositoryname"
          className="w-full p-3 text-sm sm:text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
        />
      </div>

      {/* 詳細設定アコーディオン */}
      <div className="mb-6">
        <button
          type="button"
          onClick={() => setShowDetails(!showDetails)}
          className="text-blue-600 hover:text-blue-800 text-sm font-bold focus:outline-none transition-colors"
        >
          {showDetails ? '▼' : '▶'} ターゲットアセット設定（ブランチ・パス・環境変数）を表示
        </button>

        {showDetails && (
          <div className="mt-4 p-4 border border-gray-200 rounded-lg bg-gray-50 space-y-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">ブランチ名</label>
              <input
                type="text"
                placeholder="main"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full p-2 border border-gray-200 rounded bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                成果物パス（リポジトリルートの場合は空欄）
              </label>
              <input
                type="text"
                placeholder="dist"
                value={distPath}
                onChange={(e) => setDistPath(e.target.value)}
                className="w-full p-2 border border-gray-200 rounded bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">環境変数 (.env 形式)</label>
              <textarea
                placeholder="NEXT_PUBLIC_API_URL=https://api.example.com"
                rows={3}
                value={envVars}
                onChange={(e) => setEnvVars(e.target.value)}
                className="w-full p-2 border border-gray-200 rounded bg-white text-xs font-mono"
              />
            </div>
          </div>
        )}
      </div>

      {/* エラー表示 */}
      {error && (
        <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs sm:text-sm">
          <strong>エラー:</strong> {error}
        </div>
      )}

      {/* デプロイ実行ボタン */}
      <button
        type="button"
        onClick={handleDeploy}
        disabled={isDeploying || !repoUrl.trim()}
        className="w-full py-4 bg-gray-950 hover:bg-gray-900 disabled:bg-gray-400 text-white font-bold rounded-lg text-sm sm:text-base tracking-wide transition-all duration-150 active:scale-[0.98]"
      >
        {isDeploying ? 'ビルド成果物を取得・マウント中...' : '同一ページ内でデプロイ・実行'}
      </button>

      {/* インメモリ実行サンドボックス（iframeマウント領域） */}
      {blobUrl && (
        <div className="mt-8 border border-gray-300 rounded-lg overflow-hidden shadow-sm">
          <div className="bg-gray-900 text-gray-200 px-4 py-2 text-xs flex justify-between items-center">
            <span className="font-mono truncate">Sandbox Runtime: {repoUrl}</span>
            <button
              type="button"
              onClick={() => setBlobUrl(null)}
              className="text-gray-400 hover:text-white ml-4 font-bold"
            >
              ✕ 閉じる
            </button>
          </div>
          <iframe
            src={blobUrl}
            title="In-Memory Sandbox Preview"
            sandbox="allow-scripts allow-forms allow-popups allow-modals"
            className="w-full h-[540px] bg-white border-0"
          />
        </div>
      )}

      {/* システム解説セクション */}
      <div className="mt-12 pt-8 border-t border-gray-200 space-y-6 text-gray-600 text-sm leading-relaxed">
        <h3 className="text-lg font-bold text-gray-950">
          💡 このシステム（アーキテクチャ）について
        </h3>
        <p>
          本ツールは、GitHub上にホストされているWebアプリケーションの<strong>「ビルド済み静的成果物（HTML/JS/CSS）」</strong>を動的に走査・取得し、独自のサンドボックス領域（インメモリ）へマウントしてプレビューを実行する軽量開発環境です。
        </p>
        <p>
          外部のホスティングサービスへの再デプロイやDNSの発行を行うことなく、現在のブラウザセッション内だけで完全に独立した実行ランタイムを展開できます。
        </p>

        {/* コアテクノロジーカード */}
        <div className="bg-gray-50 p-5 rounded-lg border border-gray-200 space-y-4">
          <h4 className="font-bold text-xs tracking-wider uppercase text-blue-600">
            主な機能とコアテクノロジー
          </h4>
          <ul className="list-disc pl-5 space-y-3 text-xs sm:text-sm text-gray-500">
            <li>
              <strong className="text-gray-800">ダイナミック・アセット・ルーティング：</strong>
              ViteやNext.js（SSGエクスポート）等のビルド時に生成されるルート相対パス（先頭スラッシュ付きの資産パス）を正規表現コンパイラでリアルタイムに解析し、jsdelivr CDNの絶対パスへ強制置換。画面のレンダリング崩れや404エラーを完全に防ぎます。
            </li>
            <li>
              <strong className="text-gray-800">インメモリ環境変数インジェクション：</strong>
              指定された環境変数（`.env` データ）を解析し、あらゆるサードパーティ製スクリプトよりも先に実行される即時関数（IIFE）として、仮想HTMLの最上部へ最優先でインジェクションします。これにより、クライアントサイドでの <code className="bg-gray-200 px-1 py-0.5 rounded text-xs font-mono">window.process.env</code> の参照エラーを完全に隔離・シールドします。
            </li>
            <li>
              <strong className="text-gray-800">セキュア・サンドボックス構造：</strong>
              キャプチャした成果物はBlob URLに変換された上で、完全に隔離された <code className="bg-gray-200 px-1 py-0.5 rounded text-xs font-mono">iframe</code> 領域へマウントされます。親ドメイン（当ポータル）のセッションやローカルストレージを汚染しない、安全なデバッグが可能です。
            </li>
          </ul>
        </div>

        {/* 注意事項 */}
        <div className="text-xs text-gray-400 space-y-1">
          <p>※本システムは静的ビルド成果物（GitHub PagesやVercelの成果物フォルダなど）をターゲットに設計されています。</p>
          <p>※ブラウザ内に完全なLinux環境（Node.jsカーネル）を展開して生ソース（.tsx / .ts）からリアルタイムにコンパイルを行う場合は、別途WebContainers API等の拡張が必要となります。</p>
        </div>
      </div>
    </div>
  )
}
