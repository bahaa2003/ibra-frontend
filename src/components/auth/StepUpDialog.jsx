import React,{useEffect,useState,useRef} from 'react';
import api from '../../services/client';
import {acceptMfaSession} from '../account/AuthenticatorCard';
export default function StepUpDialog(){
 const active=useRef(null);
 const [pending,setPending]=useState(null);const [otp,setOtp]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 useEffect(()=>{const handler=event=>{if(active.current){event.detail.cancel();return;}active.current=event.detail;setPending(active.current);};window.addEventListener('ibra-step-up',handler);return()=>{window.removeEventListener('ibra-step-up',handler);active.current?.cancel();};},[]);
 const close=()=>{pending.cancel();active.current=null;setPending(null);setOtp('');};
 if(!pending)return null;
 return <div role="dialog" aria-modal="true" aria-label="Verify sensitive action" className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center"><div className="bg-white text-black p-6 rounded-xl space-y-3">
 <h2>Verify sensitive action</h2><p>Enter a fresh authenticator code. Routine operations do not require this check.</p>
 <input aria-label="Step-up authenticator code" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))}/>
 <button disabled={busy||otp.length!==6} onClick={async()=>{setBusy(true);setError('');try{const challenge=await api.auth.mfa('step-up');const result=await api.auth.mfa('step-up/verify',{tempToken:challenge.tempToken,otp});acceptMfaSession(result);pending.complete();active.current=null;setPending(null);setOtp('');}catch(err){setError(err.message);}finally{setBusy(false);}}}>Verify and continue</button>
 <button disabled={busy} onClick={close}>Cancel</button>{error&&<p role="alert">{error}</p>}
 </div></div>;
}
