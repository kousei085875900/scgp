export default function Test3Page() {
  return (
    <main className="p-4">
      <form className="border border-gray-300 p-4 space-y-3">
     <div className="flex flex-col gap-4 md:flex-row md:items-center">
      <img
        src="https://cdn.discordapp.com/avatars/1060166427664973845/f631911d66fd1a46b8f9d93afa8a17d6.webp?size=1280"
        alt="li mondo"
        className="w-full rounded md:w-64 shrink-0"
      />
      <div>
        <h2 className="text-lg font-bold">li mondo</h2>
        <p className="mt-1 text-sm text-gray-700">
          ウェブサイトやよくわからないものを主にバイブコーディングで作っている。
        </p>
        <a href="https://limondo.net/" target="_blank" rel="noopener noreferrer"className="text-blue-500 hover:underline">
  　　　　ポートフォリオリンク
　　　　</a>
      </div>
    </div>
      </form>
    </main>
  );
}
