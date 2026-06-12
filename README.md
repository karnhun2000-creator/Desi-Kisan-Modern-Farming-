# किसान खाता (Kisan Khata)

Ek simple, ads-free khata-bahi web app — farmers/customers ka lena-dena (udhaar/payment), gaon-wise total, payment reminder, WhatsApp message aur print/PDF report.

Sara data sirf **aapke browser** me save hota hai (localStorage). Koi server, koi ads, koi tracking nahi.

---

## 1. Apne computer par chalakar dekhna (local test)

Pehle [Node.js](https://nodejs.org) install karo (LTS version), uske baad terminal me:

```bash
npm install
npm run dev
```

Terminal me ek link milega jaise `http://localhost:5173` — usi browser me kholo.

---

## 2. Website banane ke liye build karna

```bash
npm run build
```

Ye `dist` folder banayega — yahi aapki final website ke files hain.

---

## 3. Free me online daalna (Vercel ka tarika)

1. [github.com](https://github.com) par account banao (free)
2. Is poore project folder ko ek naye GitHub repository me upload karo
3. [vercel.com](https://vercel.com) par GitHub se login karo
4. "New Project" → apna repository select karo
5. Vercel khud detect kar lega ki ye Vite project hai — bas "Deploy" dabao
6. 1-2 minute me ek link milega jaise `kisan-khata.vercel.app` — yahi aapki live site hai

Netlify par bhi same process hai (drag & drop bhi kar sakte ho `dist` folder).

---

## Important note

- Data har device/browser me **alag-alag** save hota hai. Agar phone aur computer dono par same data chahiye, to dono jagah manually entries karni hongi (ya ek hi device/browser use karo).
- Browser ka data clear karne se (cache/history clear) khata data bhi delete ho sakta hai — kabhi-kabhi "रिपोर्ट" se print/PDF lekar backup rakh lena.
