"use client";
import { useState } from "react";
const destinations = [
["Vietnam","🇻🇳","Hanoi · Da Nang",280,35],["Malaysia","🇲🇾","Kuala Lumpur · Penang",230,40],["Thailand","🇹🇭","Bangkok · Krabi",300,45],["Indonesia","🇮🇩","Bali · Ubud",400,40],["Singapore","🇸🇬","Singapore",250,100],["Japan","🇯🇵","Tokyo · Osaka",650,100],["Nepal","🇳🇵","Kathmandu · Pokhara",350,30],["Cambodia","🇰🇭","Siem Reap · Phnom Penh",420,32]
] as const;
export default function Explore() {
 const [budget,setBudget]=useState(1000);
 const [days,setDays]=useState(7);
 const [people,setPeople]=useState(1);
 const [style,setStyle]=useState(1);
 const [only,setOnly]=useState(true);
 const [query,setQuery]=useState({budget,days,people,style});
 const results=destinations.map(([name,flag,city,flight,daily])=>{
 const air=flight*query.people, ground=Math.round(daily*query.days*query.people*query.style), visa=40*query.people, insurance=20*query.people;
 const reserve=Math.round((air+ground+visa+insurance)*.1);
 return {name,flag,city,air,ground,visa,insurance,reserve,total:air+ground+visa+insurance+reserve};
 }).sort((a,b)=>a.total-b.total).filter(d=>!only||d.total<=query.budget);
 return <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
 <header className="mb-6 flex items-center justify-between"><a href="/" className="text-3xl font-bold tracking-tight">ayaale.</a><a href="#explore">Explore destinations</a></header>
 <section className="rounded-3xl bg-[#103b34] px-6 py-12 text-white sm:px-12 sm:py-20">
 <p className="text-sm font-semibold tracking-widest text-[#c8e5d7]">YOUR NEXT ADVENTURE STARTS HERE</p>
 <h1 className="my-6 max-w-3xl text-5xl font-bold tracking-tight sm:text-7xl">Where can your budget take you?</h1>
 <p className="mb-8 text-lg text-[#d3e5dd]">Discover Asia. Know the cost before you go.</p>
 <form className="grid gap-4 rounded-2xl bg-white p-5 text-[#17352e] sm:grid-cols-2 lg:grid-cols-5" onSubmit={e=>{e.preventDefault();setQuery({budget,days,people,style});}}>
 <label className="grid gap-2 text-sm">Departure city<input readOnly value="Colombo" className="rounded-lg border p-3"/></label>
 <label className="grid gap-2 text-sm">Total budget (USD)<input required type="number" min="1" value={budget} onChange={e=>setBudget(Number(e.target.value))} className="rounded-lg border p-3"/></label>
 <label className="grid gap-2 text-sm">Days<input required type="number" min="1" max="90" value={days} onChange={e=>setDays(Number(e.target.value))} className="rounded-lg border p-3"/></label>
 <label className="grid gap-2 text-sm">Travelers<input required type="number" min="1" max="12" value={people} onChange={e=>setPeople(Number(e.target.value))} className="rounded-lg border p-3"/></label>
 <label className="grid gap-2 text-sm">Travel style<select value={style} onChange={e=>setStyle(Number(e.target.value))} className="rounded-lg border p-3"><option value={1}>Budget</option><option value={1.8}>Comfort</option><option value={3}>Premium</option></select></label>
 <button className="rounded-xl bg-[#d8ed9b] p-3 font-bold sm:col-span-2 lg:col-span-5">Explore destinations →</button>
 </form><p className="mt-4 text-sm text-[#d3e5dd]">Demonstration estimates · No sign-up required</p></section>
 <section id="explore" className="py-12"><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-3xl font-bold">{results.length} destinations to explore</h2><label className="flex gap-2"><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/>Within budget only</label></div>
 <p className="my-4 text-sm">Illustrative Colombo departure prices, not live quotes. Visa allowance does not establish eligibility.</p>
 <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{results.map(d=><article key={d.name} className="overflow-hidden rounded-2xl border bg-white text-[#17352e]"><div className="bg-gradient-to-br from-[#103b34] to-[#528674] p-8 text-white"><span className="text-4xl">{d.flag}</span><h3 className="mt-8 text-3xl font-bold">{d.name}</h3></div><div className="p-5"><p>{d.city}</p><p className="mt-4 text-sm">Estimated total for {query.people} traveler(s), {query.days} days</p><p className="text-3xl font-bold">${d.total.toLocaleString()}</p><p className="my-2 text-sm">{d.total<=query.budget?"Within budget":"Over budget"}</p><details className="mt-4 rounded-lg border p-3"><summary className="cursor-pointer font-semibold">View cost breakdown</summary><dl className="mt-3 space-y-2">{[["Return flights",d.air],["Stay, food and activities",d.ground],["Visa allowance",d.visa],["Insurance allowance",d.insurance],["Contingency",d.reserve]].map(([label,value])=><div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd>${value}</dd></div>)}</dl></details></div></article>)}</div>
 {!results.length&&<p>No destinations match. Increase your budget or show all destinations.</p>}</section>
 <section className="rounded-2xl bg-[#e9efe5] p-8 text-[#17352e]"><h2 className="text-2xl font-bold">Less guessing. More exploring.</h2><p className="mt-3">Set your budget, compare destinations and review every cost before booking.</p></section></main>;
}
