// The small share button under "Race friends": it copies the address of the game, to send to a friend.
{
  const button = $("share"), words = $("share-words");
  // The same address as on the picture that chats show, so it is written down in one place only (og:url in index.html)
  const link = document.querySelector('meta[property="og:url"]').content;
  let timer;
  button.onclick = async () => {
    button.blur();
    sound.tick();
    let copied = true;
    try { await navigator.clipboard.writeText(link); } catch (e) { copied = false; }
    // Without permission to copy, show the address, so that it can be selected or typed over
    words.textContent = copied ? "Link copied! Send it to your friends." : link;
    button.parentElement.classList.toggle("copied", copied);
    clearTimeout(timer);
    timer = setTimeout(() => { words.textContent = ""; button.parentElement.classList.remove("copied"); }, copied ? 2500 : 12000);
  };
}
