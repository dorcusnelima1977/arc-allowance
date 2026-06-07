"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "recipient", type: "address" }, { name: "label", type: "string" }, { name: "amountPerPeriod", type: "uint256" }, { name: "periodDays", type: "uint256" }], outputs: [] },
  { name: "claim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "topUp", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "cancel", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "claimable", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bool" }] },
  { name: "nextClaimAt", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "getAllowance", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "sponsor", type: "address" }, { name: "recipient", type: "address" }, { name: "label", type: "string" }, { name: "amountPerPeriod", type: "uint256" }, { name: "period", type: "uint256" }, { name: "escrow", type: "uint256" }, { name: "lastClaim", type: "uint256" }, { name: "active", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "totalAllowances", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

function Countdown({ at }: { at: bigint }) {
  const [t, setT] = useState("");
  useEffect(() => { const u=()=>{const d=Number(at)*1000-Date.now();if(d<=0){setT("Ready!");return;}const dd=Math.floor(d/86400000),h=Math.floor(d%86400000/3600000),m=Math.floor(d%3600000/60000);setT(dd>0?`${dd}d ${h}h`:`${h}h ${m}m`);};u();const id=setInterval(u,30000);return()=>clearInterval(id);},[at]);
  return <span>{t}</span>;
}

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [form, setForm] = useState({ recipient: "", label: "", amount: "10", days: "7", deposit: "50" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalAllowances" });
  const { data: a, refetch: rA } = useReadContract({ address: ADDR, abi: ABI, functionName: "getAllowance", args: [BigInt(viewId||"0")] });
  const { data: canClaim, refetch: rClaim } = useReadContract({ address: ADDR, abi: ABI, functionName: "claimable", args: [BigInt(viewId||"0")] });
  const { data: nextAt } = useReadContract({ address: ADDR, abi: ABI, functionName: "nextClaimAt", args: [BigInt(viewId||"0")] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rA(); rClaim(); reset(); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isRecipient = address?.toLowerCase() === a?.recipient.toLowerCase();
  const isSponsor = address?.toLowerCase() === a?.sponsor.toLowerCase();

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">💵</span><span className="font-bold text-lg">Arc Allowance</span><span className="text-xs bg-green-500/20 text-green-400 border border-green-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} allowances</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-green-400 to-teal-500 bg-clip-text text-transparent">Allowance 💵</h1><p className="text-gray-400 text-sm mt-1">Recurring USDC, claim each period</p></div>
        {busy && <div className="text-center text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["view","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-green-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="create"?"New Allowance":"View"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Recipient</label><input value={form.recipient} onChange={e=>setForm(f=>({...f,recipient:e.target.value}))} placeholder="0x..." className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-green-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Label</label><input value={form.label} onChange={e=>setForm(f=>({...f,label:e.target.value}))} placeholder="Weekly allowance" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-green-500" /></div>
          <div className="grid grid-cols-3 gap-3">
            {[["amount","Per period"],["days","Every (days)"],["deposit","Deposit (USDC)"]].map(([k,l])=><div key={k} className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">{l}</label><input value={(form as any)[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-green-500" /></div>)}
          </div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.recipient as `0x${string}`,form.label,parseEther(form.amount||"0"),BigInt(form.days||"1")],value:parseEther(form.deposit||"0")})} disabled={!isConnected||busy||!form.recipient} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-green-500 to-teal-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"Creating...":"Create Allowance 💵"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Allowance ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-green-500" />
          {a && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-lg">{a.label || "Allowance"}</h3><p className="text-xs text-gray-500">{fmt(a.sponsor)} → {fmt(a.recipient)}</p></div><span className={`text-xs px-2 py-1 rounded-full font-semibold ${a.active?"bg-green-500/20 text-green-400":"bg-gray-700 text-gray-400"}`}>{a.active?"Active":"Cancelled"}</span></div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-3"><div className="text-xs text-green-400">Per period</div><div className="font-bold text-green-300">{formatEther(a.amountPerPeriod)} USDC</div></div>
              <div className="bg-gray-800 rounded-xl p-3"><div className="text-xs text-gray-500">Escrow left</div><div className="font-bold">{formatEther(a.escrow)} USDC</div></div>
            </div>
            {nextAt !== undefined && a.active && <div className="text-center text-sm text-gray-400">Next claim: {canClaim ? <span className="text-green-400 font-semibold">Ready now ✅</span> : <span className="text-gray-400"><Countdown at={nextAt} /></span>}</div>}
            {a.active && isRecipient && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"claim",args:[BigInt(viewId)]})} disabled={busy||!canClaim} className="w-full py-3 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":canClaim?`Claim ${formatEther(a.amountPerPeriod)} USDC`:"Not yet claimable"}</button>}
            {a.active && isSponsor && <div className="flex gap-2"><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"topUp",args:[BigInt(viewId)],value:a.amountPerPeriod})} disabled={busy} className="flex-1 py-2.5 bg-gray-700 text-white font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Top Up"}</button><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"cancel",args:[BigInt(viewId)]})} disabled={busy} className="flex-1 py-2.5 bg-gray-700 text-gray-300 font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Cancel & Refund"}</button></div>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
