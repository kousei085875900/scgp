import React from 'react'

export default function Home() {
  return (
    <div className="space-y-12 w-full">
      <div className="space-y-6">
       
        
        {/* メインタイトル */}
        <h1 className="text-4xl sm:text-6xl font-black text-red-600 tracking-tight leading-tight">
          shadow company gunpack<br />
        </h1>

        {/* 組織概要セクション */}
        <div className=" text-sm sm:text-base max-w-xl leading-relaxed font-medium whitespace-pre-wrap">
          {`shadow company gunpackはshadow company addonに追加の銃器を追加する拡張パックとして開発しています（今のところ未完成`}
        </div>

        <hr className="border-gray-200 my-6" />

        {/* 重要なお知らせセクション */}
        <div className=" text-sm sm:text-base max-w-xl leading-relaxed font-medium whitespace-pre-wrap">
          {`shadow company addonはこちらのdiscordサーバーからダウンロードできます:
`}
        </div>
         {/*リンク移動ボタン------------------------------------*/}
      　<a href="https://discord.gg/xXwaV3N7EA" target="_blank" rel="noopener noreferrer"className="text-blue-500 hover:underline">
  　　　　https://discord.gg/xXwaV3N7EA
　　　　</a>

   
        
        
      </div>
    </div>
  )
}
