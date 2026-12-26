const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = (process.env.BASE_URL || "https://erfantools.com").replace(/\/$/, "");
const STORE_NAME = process.env.STORE_NAME || "Erfantools";
const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "30kb" }));
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 }));
app.use(express.static(path.join(__dirname, "public")));

const productsFile = path.join(dataDir, "products.json");
const ordersFile = path.join(dataDir, "orders.json");
if (!fs.existsSync(productsFile)) {
  fs.writeFileSync(productsFile, JSON.stringify([
    {id:1,name:"دریل برقی",category:"ابزار برقی",price:2450000,description:"دریل برقی مناسب کارهای خانگی و کارگاهی.",emoji:"🔩",available:true},
    {id:2,name:"مجموعه آچار",category:"ابزار دستی",price:890000,description:"مجموعه آچار کاربردی برای تعمیرات عمومی.",emoji:"🔧",available:true},
    {id:3,name:"متر اندازه‌گیری",category:"ابزار اندازه‌گیری",price:185000,description:"متر مقاوم برای اندازه‌گیری روزمره.",emoji:"📏",available:true}
  ], null, 2));
}
if (!fs.existsSync(ordersFile)) fs.writeFileSync(ordersFile, "[]");

const read = f => JSON.parse(fs.readFileSync(f, "utf8"));
const write = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));

app.get("/api/products", (req,res) => res.json(read(productsFile).filter(p => p.available)));
app.post("/api/orders", (req,res) => {
  const {name, phone, address, items} = req.body || {};
  if (!name || !phone || !address || !Array.isArray(items) || !items.length) return res.status(400).json({error:"اطلاعات سفارش کامل نیست."});
  const products = read(productsFile);
  let total = 0;
  const lines = [];
  for (const item of items) {
    const p = products.find(x => x.id === Number(item.id) && x.available);
    const qty = Math.max(1, Math.min(20, Number(item.qty) || 1));
    if (!p) return res.status(400).json({error:"یکی از محصولات موجود نیست."});
    total += p.price * qty;
    lines.push({id:p.id,name:p.name,price:p.price,qty});
  }
  const orders = read(ordersFile);
  const order = {id:Date.now(),createdAt:new Date().toISOString(),name:String(name).slice(0,100),phone:String(phone).slice(0,30),address:String(address).slice(0,500),items:lines,total,status:"در انتظار تماس"};
  orders.push(order); write(ordersFile,orders);
  res.json({ok:true,orderId:order.id,total});
});

app.get("/robots.txt", (req,res) => res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${BASE_URL}/sitemap.xml\n`));
app.get("/sitemap.xml", (req,res) => {
  const urls = ["", "/#products", "/#about", "/#contact"];
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${BASE_URL}${u}</loc></url>`).join("")}</urlset>`);
});
app.get("*", (req,res) => res.sendFile(path.join(__dirname,"public","index.html")));

app.listen(PORT, () => console.log(`${STORE_NAME} running on port ${PORT}`));
