import { useEffect } from 'react';
import axios from 'axios';
import { useFeatures } from '../../FeatureAccess';
export default function StoreActivity() {
  const { features } = useFeatures();
  useEffect(() => {
    const api = process.env.REACT_APP_API_URL;
    let id = sessionStorage.getItem('hayroo-session');
    if (!id) { id = window.crypto.randomUUID(); sessionStorage.setItem('hayroo-session', id); }
    if (features.reports && !sessionStorage.getItem('hayroo-visit-sent')) axios.post(`${api}/api/commerce/visit`, { sessionId: id }).then(() => sessionStorage.setItem('hayroo-visit-sent', '1')).catch(() => {});
    if (!features.recovery) return undefined;
    let previous = localStorage.getItem('cart') || '[]', saved = null;
    const save = () => { const cart = localStorage.getItem('cart') || '[]'; if (localStorage.getItem('jwt') && cart !== saved && (cart !== '[]' || previous !== '[]')) { saved = cart; axios.put(`${api}/api/commerce/my/cart`, { items: JSON.parse(cart) }).catch(() => { saved = null; }); } previous = cart; };
    save(); const timer = setInterval(save, 5000); return () => clearInterval(timer);
  }, [features.recovery, features.reports]);
  return null;
}
