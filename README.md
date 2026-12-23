# Triton Exterior Cleaning website

The website for Triton Exterior Cleaning, built with Next.js. It builds to a folder of plain files, so there is no database, no login and no plugins to keep updated, and almost any web host can run it.

## Run it on your computer

Install [Node.js](https://nodejs.org) (version 22 or newer), open a terminal in this folder, then:

```
npm install
npm run dev
```

Open http://localhost:3000. Changes appear as you save them.

## Change the words or contact details

Nearly all the text, plus the phone number, email and social links, is in `src/lib/site.ts`. Edit the text between the quote marks and save. The phone number appears three times there (`phone`, `phoneHref`, `smsHref`), so change all three. It is also in `src/app/layout.tsx` and `src/app/contact/page.tsx`, in the details Google reads.

## Change a photo

1. Replace the file in `assets/originals`, keeping the same file name.
2. Run `npm run images`. This makes the smaller versions phones need and removes hidden location data from the photo.

## Put it online

### Vercel

Connect this project to a Vercel account and it deploys with no settings to change. Or, from this folder, run `npx vercel --prod`. Vercel's free Hobby plan is for non-commercial use only, so a business site needs a paid plan.

The temporary `.vercel.app` address tells Google not to list it, so it can't compete with your real domain. This stops applying once your own domain is connected.

### Any web host

```
npm install
npm run build
```

Upload everything **inside** the new `out` folder to your host's public folder (often called `public_html`). If an old WordPress site is there, back it up and move it out first. Set the host's "page not found" page to `404.html`.

### Docker, on your own server

```
docker build -t triton-website .
docker run -d --restart unless-stopped -p 80:8080 triton-website
```

This serves plain http. Put something that handles https in front of it, such as Caddy, Cloudflare or your host's proxy.

## Move the domain over

The page addresses match the old site (`/about/`, `/services/`, `/contact/`), so existing links and Google results keep working.

1. Put the new site online and check it.
2. Add `tritonexteriorcleaning.co.uk` and `www.tritonexteriorcleaning.co.uk` to the new host. It will tell you which DNS records to set.
3. Where the domain is managed, change only the website records it names (usually `A` for the main domain and `CNAME` for `www`).

**Keep the email records.** Leave every `MX` and `TXT` record as it is, or contact@tritonexteriorcleaning.co.uk can stop receiving email. Avoid changing the nameservers. If you must, copy every record across first. Don't cancel the old hosting until you know whether it also runs your email.

## How the quote form works

The form writes a tidy message from what the customer enters, then opens their own text or email app with it filled in, and they press send. Enquiries arrive as normal texts and emails, and you can reply straight away.

### Discord notifications

When someone presses a send or copy button, a copy of the quote, with any photos, can also go to a Discord channel. To turn this on, put the channel's webhook address in a file called `.env.local` in this folder, then build:

```
NEXT_PUBLIC_DISCORD_WEBHOOK=https://discord.com/api/webhooks/...
```

On Vercel, add the same name and value under Settings, Environment Variables, then redeploy. With Docker, add `--build-arg NEXT_PUBLIC_DISCORD_WEBHOOK=...` to `docker build`. Without it, the form works as normal and nothing is sent to Discord.

Don't commit the address. It also ends up in the built site, where anyone who looks can find it, so if it gets spammed, delete the webhook in Discord and set a new one.
