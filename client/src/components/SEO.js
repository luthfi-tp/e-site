import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const routes = [
  [/^\/$/, "Hayroo | Shop quality products", "Discover featured products, browse categories and shop online with Hayroo."],
  [/^\/products\/category\//, "Shop by category | Hayroo", "Browse products from this Hayroo category."],
  [/^\/products\//, "Product details | Hayroo", "View product details, availability and customer reviews at Hayroo."],
  [/^\/wish-list$/, "Wishlist | Hayroo", "Your saved products on Hayroo."],
  [/^\/checkout$/, "Checkout | Hayroo", "Review your Hayroo order and complete checkout securely."],
];

export default function SEO() {
  const location = useLocation();
  useEffect(() => {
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
  }, [location.pathname]);
  return null;
}
