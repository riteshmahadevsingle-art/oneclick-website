# Oneclick.com — Freelance Photography & Video Editing Studio

Official **Silver • Gold • Diamond** package showcase, 4-step client inquiry flow, Meta Ads landing page, client mobile-login portal, and owner notification inbox for **Oneclick.com**.

## Live Public Link (`https://`) Banana — 100% Free (Meta Ads & Google Ke Liye)

`http://localhost:8080` sirf aapke computer par chalta hai. Logon ko WhatsApp par bhejne, Meta Ads me lagane, aur Google Search par dikhane ke liye is folder ko **Render.com** par free me live karein:

1. **GitHub par Free Account banayein** ([github.com](https://github.com)) aur ek nayi repository (e.g. `oneclick-website`) banakar yeh poora `one-film` folder usme upload karein.
2. **Render.com par Free Account banayein** ([render.com](https://render.com)):
   - Click **New +** -> **Web Service** -> apni GitHub repository select karein.
   - Render apne aap [Dockerfile](./Dockerfile) aur [render.yaml](./render.yaml) detect kar lega (**Free Plan** select karein).
   - Deploy hote hi aapko aapka permanent live link mil jayega, jaise: `https://oneclick-studio.onrender.com`
3. **Meta Ads me Link Lagayein:**
   - Apne live link par jaakar **🔔 Owner Inbox** kholein (`Default password: onefilm2026` — Settings tab se turant badal lein).
   - **Meta Ads & Services** tab me aapko **Meta Ad Connect URL** milega (UTM tracking ke saath) — usse copy karke apne Facebook / Instagram Ad ke **Website URL** me paste karein.
   - Apna **Meta Pixel ID** bhi wahin paste karein taaki leads track ho sakein.
4. **Google Search par Website Laayein:**
   - [Google Search Console](https://search.google.com/search-console) par jaakar apna live `https://...` URL add aur verify karein, aur **Request Indexing** par click karein taaki Google Search par aapki website dikhne lage.
   - *(Optional)* Agar aap apna khud ka domain `oneclick.com` ya `.in` kharidte hain, to Render -> **Settings -> Custom Domains** me jod sakte hain.

> **Important Note (Free Plan Storage):** Render ke free plan par server restart hone par local `data/` aur `uploads/` reset ho sakte hain. Owner Upload tab me direct video/image URLs use karna ya baad me persistent storage add karna safe rehta hai.

## Run Locally (Mac / Linux)
```bash
ruby server.rb
```
Open: `http://localhost:8080`
