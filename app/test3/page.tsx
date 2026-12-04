export function BorderOnlyForm() {
  return (
    <form className="border border-gray-300 p-4 space-y-3">
      <input type="text" className="block w-full border border-gray-300 px-2 py-1" />
      <textarea rows={3} className="block w-full border border-gray-300 px-2 py-1" />
    </form>
  );
}
