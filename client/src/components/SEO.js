import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import axios from 'axios';

const routes = [
  [/^\/$/, "Hayroo | Shop quality products", "Discover featured products, browse categories and shop online with Hayroo."],
  [/^\/products\/category\//, "Shop by category | Hayroo", "Browse products from this Hayroo category."],
  [/^\/products\//, "Product details | Hayroo", "View product details, availability and customer reviews at Hayroo."],
  [/^\/wish-list$/, "Wishlist | Hayroo", "Your saved products on Hayroo."],
  [/^\/checkout$/, "Checkout | Hayroo", "Review your Hayroo order and complete checkout securely."],
  [/^\/(about|contact|shipping|returns|cancellation|payment-and-delivery|privacy|terms|faq)$/, "Customer information | Hayroo", "Learn about Hayroo delivery, payment, returns and customer support."],
];

export default function SEO() {
  const location = useLocation();
  useEffect(() => {
    let active = true;
    const match = routes.find(([pattern]) => pattern.test(location.pathname));
    const [title, description] = match ? match.slice(1) : ["Hayroo", "Shop online at Hayroo."];
    document.title = title;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    meta.content = description;
    [["og:title", title], ["og:description", description], ["og:type", "website"]].forEach(([property, content]) => {
      let tag = document.querySelector(`meta[property="${property}"]`);
      if (!tag) { tag = document.createElement("meta"); tag.setAttribute("property", property); document.head.appendChild(tag); }
      tag.content = content;
    });
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) { robots = document.createElement("meta"); robots.name = "robots"; document.head.appendChild(robots); }
    robots.content = location.pathname.startsWith("/admin") || location.pathname.startsWith("/user") ? "noindex,nofollow" : "index,follow";
    const parts = location.pathname.match(/^\/products\/(category\/)?([a-f0-9]{24})$/i);
    if (parts) axios.get(`${process.env.REACT_APP_API_URL}/api/commerce/seo/${parts[1] ? 'category' : 'product'}/${parts[2]}`).then(({ data }) => {
      if (!active) return;
      const title = data.seoTitle || `${data.pName || data.cName || 'Shop'} | Hayroo`, desc = data.seoDescription || data.pDescription || data.cDescription || description;
      document.title = title; meta.content = desc;
      document.querySelector('meta[property="og:title"]').content = title; document.querySelector('meta[property="og:description"]').content = desc;
    }).catch(() => {});
    return () => { active = false; };
  }, [location.pathname]);
  return null;
}
