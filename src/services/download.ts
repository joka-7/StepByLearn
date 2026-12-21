/** Hands the browser a text file to save. */
export function saveTextFile(content: string, name: string, type: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  // Attached to the page: some browsers ignore the file name of a detached link.
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked later, not at once: the download may not have started when click() returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
