import React, { useEffect, useState } from 'react';
const fetchAsset = async (src) => {
  const base = import.meta.env.VITE_API_BASE_URL || 'https://ibra-backend.onrender.com/api';
  const target = new URL(src, base);
  if (target.origin !== new URL(base).origin || !target.pathname.startsWith('/uploads/deposits/')) throw new Error('Invalid private asset');
  const token = JSON.parse(localStorage.getItem('auth-storage') || '{}')?.state?.token;
  const response = await fetch(target, { headers: { Authorization: `Bearer ${token || ''}` }, cache: 'no-store' });
  if (!response.ok) throw new Error('Receipt unavailable');
  return URL.createObjectURL(await response.blob());
};
export function PrivateImage({ src, ...props }) {
  const [url,setUrl] = useState(null);
  useEffect(()=> {
    let active=true, objectUrl;
    fetchAsset(src).then(value=> { objectUrl=value; if(active) setUrl(value); else URL.revokeObjectURL(value); }).catch(()=>setUrl(null));
    return ()=> { active=false; if(objectUrl) URL.revokeObjectURL(objectUrl); };
  },[src]);
  return url ? <img src={url} {...props} /> : <span role="status">الإيصال غير متاح</span>;
}
export function PrivateAssetLink({ href, children, ...props }) {
  const [error,setError]=useState(false);
  const download = async event => {
    event.preventDefault(); setError(false);
    try {
      const url=await fetchAsset(href); const anchor=document.createElement('a');
      anchor.href=url; anchor.download=new URL(href,window.location.origin).pathname.split('/').pop(); anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch { setError(true); }
  };
  return <><a {...props} href="#receipt" onClick={download}>{children}</a>{error && <span role="alert">تعذر تحميل الإيصال</span>}</>;
}
