/**
 * Tells the site's owner on Discord when someone uses the quote form.
 * The address comes from NEXT_PUBLIC_DISCORD_WEBHOOK when the site is built, and stays out of the code. Without it, nothing is sent.
 * It is still readable by anyone who inspects the live site (accepted by the owner).
 * If it is ever abused, delete the webhook in Discord, set a new one and rebuild.
 */
const WEBHOOK = process.env.NEXT_PUBLIC_DISCORD_WEBHOOK;

const pause = (ms: number) => new Promise((f) => setTimeout(f, ms));

async function post(payload: object, files: File[] = []) {
  if (!WEBHOOK) return false;
  const body = new FormData();
  body.append("payload_json", JSON.stringify({ username: "Triton website", allowed_mentions: { parse: [] }, ...payload }));
  files.forEach((f, i) => body.append(`files[${i}]`, f, f.name));
  for (let go = 0; ; go++) {
    // keepalive lets the words get through while the phone switches to the messages app. It is too small for photos.
    const r = await fetch(WEBHOOK, { method: "POST", body, keepalive: !files.length }).catch(() => null);
    if (r?.ok) return true;
    if (go === 2 || (r && r.status !== 429 && r.status < 500)) return false;
    await pause(1500 * (go + 1));
  }
}

let last = "";

/** Sends each finished quote once, however many of the buttons are pressed. Never gets in the visitor's way. */
export async function notify(message: string, how: string, photos: File[]) {
  const key = `${message}\n${photos.map((f) => f.size).join()}`;
  if (key === last) return;
  last = key;
  const told = await post({
    embeds: [{
      title: "New quote request", color: 0x0e6cab, description: message.slice(0, 3900),
      footer: { text: `They pressed: ${how}` }, timestamp: new Date().toISOString(),
    }],
  });
  if (!told && last === key) last = "";
  if (photos.length) await post({ content: "Photos for the quote request above" }, photos);
}
