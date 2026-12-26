// The Feedback button, under the cog on the start screen: what a player writes there arrives in the mailbox of the game.
//
// A page in a browser cannot send an email by itself, so Web3Forms does it. It knows the address by the key in settings.js.
{
  const box = $("feedback"), form = box.querySelector("form"), text = $("feedback-text"), mail = $("feedback-mail"), words = $("feedback-words"), send = $("feedback-send");
  const isOpen = () => box.classList.contains("show");
  const close = () => { document.activeElement.blur(); box.classList.remove("show"); };   // what was typed stays, for when it opens again

  $("open-feedback").hidden = !SETTINGS.feedbackKey;
  $("open-feedback").onclick = () => {
    $("open-feedback").blur();
    sound.tick();
    words.textContent = "";
    box.classList.add("show");
  };
  $("feedback-close").onclick = close;

  form.onsubmit = async (e) => {
    e.preventDefault();
    const message = text.value.trim(), email = mail.value.trim();
    if (send.disabled) return;
    if (!message) { words.textContent = "Write something first."; return; }
    send.disabled = true;
    words.textContent = "Sending…";
    try {
      const answer = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          access_key: SETTINGS.feedbackKey,
          subject: "Feedback on Dyno Dash",
          from_name: "Dyno Dash",
          message,
          ...(email && { email }),   // answering the message then goes to the player
          map: save.map,
          browser: navigator.userAgent,
          screen: `${innerWidth} x ${innerHeight}`,
          botcheck: $("feedback-trap").checked,
        }),
      });
      if (!answer.ok || !(await answer.json()).success) throw new Error(`answer ${answer.status}`);
      if (text.value.trim() === message) text.value = "";   // unless more was typed in the meantime
      sound.buy();
      words.textContent = "Thank you! Your feedback was sent.";
    } catch (e) {
      console.info("Feedback not sent:", e.message);
      sound.no();
      words.textContent = "That did not work. Your words are still here, so try again in a bit.";
    }
    send.disabled = false;
  };

  // While it is open, keys are for typing and not for the game
  for (const type of ["keydown", "keyup"]) document.addEventListener(type, (e) => {
    if (!isOpen()) return;
    e.stopPropagation();
    if (type === "keydown" && e.code === "Escape") close();
  }, true);
}
