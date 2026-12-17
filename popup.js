"use strict";
const depth = document.querySelector('#depth');
const button = document.querySelector('#expand');
const test = document.querySelector('#test');
const status = document.querySelector('#status');
for (let n=2; n<=20; n++) depth.add(new Option(`Through level ${n}`, String(n)));
depth.addEventListener('change', () => {button.textContent = depth.value === 'all' ? 'Expand all' : `Expand through level ${depth.value}`;});
button.addEventListener('click', () => run(false));
test.addEventListener('click', () => run(true));
async function run(one) {
  test.disabled = button.disabled = depth.disabled = true;
  status.textContent = 'Expanding the Outline…';
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if (!tab?.url || tab.id == null || !/^https:\/\/app(?:\.[a-z0-9-]+)*\.contentstack\.com(?:\/|$)/i.test(tab.url)) {
      status.textContent = 'Open a Contentstack CMS entry in this tab first.'; return;
    }
    const [{result} = {}] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:expandOutline,args:[depth.value === 'all' ? null : Number(depth.value),tab.url,one]});
    status.textContent = result || 'No result. Open the entry Outline and try again.';
  } catch { status.textContent = 'Chrome could not run the extension. Check site access or managed browser restrictions.'; }
  finally {test.disabled = button.disabled = depth.disabled = false;}
}
 
async function expandOutline(limit, expectedUrl, one) {
  if (location.href !== expectedUrl || location.protocol !== 'https:' || !/^app(?:\.[a-z0-9-]+)*\.contentstack\.com$/i.test(location.hostname)) return 'The tab changed. Reopen the extension on your entry.';
  const key = '__csOutlineExpanderRunning';
  if (globalThis[key]) return 'Expansion is already running on this tab.';
  globalThis[key] = true;
  try {
    const max = Number.isInteger(limit) ? Math.min(20,Math.max(2,limit)) : Infinity;
    const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
    const norm = s => (s || '').trim().replace(/\s+/g,' ').toLowerCase();
    const visible = el => el.getClientRects().length > 0 && !el.closest('[hidden],[inert],[aria-hidden="true"]') && getComputedStyle(el).visibility === 'visible';
    const holder = 'div.iconsholder[data-outlinename]';
    const arrow = `${holder} > span.icons.nested[tabindex] > svg.chevron[name="ChevronExtraSmall"][data-test-id="cs-icon"]`;
    const blocked = 'a,button,input,textarea,select,[contenteditable="true"],[role="dialog"],[role="menu"],[aria-disabled="true"]';
    const branches = scope => [...scope.querySelectorAll(arrow)].filter(svg => visible(svg) && !svg.closest(blocked));
    const search = [...document.querySelectorAll('input[placeholder],input[aria-label]')].find(el => visible(el) && /^search for items[. …]*$/.test(norm(el.getAttribute('placeholder') || el.getAttribute('aria-label'))) && el.getBoundingClientRect().left < innerWidth*.35);
    if (!search) return 'Open the left Outline. Its search box was not found.';
    if (search.value.trim()) return 'Clear the Outline search first so all branches can be found.';
    let scope;
    for (let p=search.parentElement;p && p!==document.body;p=p.parentElement) {
      const box=p.getBoundingClientRect();
      if (box.width>Math.min(600,innerWidth*.65) || box.left>innerWidth*.35) break;
      if (branches(p).length) {scope=p;break;}
    }
    if (!scope) return 'The Outline search was found, but no matching chevrons were found. Check that the Outline has expandable groups.';
    const tried=new WeakSet();
    const start=Date.now();
    let opened=0,attempts=0,quiet=0,unverified=0;
    const triedKeys=new Set();
    const branchId=el=>{
      const row=el.closest(holder), key=rowKey(row);
      const matches=[...scope.querySelectorAll(holder)].filter(other=>rowKey(other)===key);
      return JSON.stringify([key,matches.indexOf(row)]);
    };
    // Child rows can have a title without an iconsholder/data-outlinename wrapper.
    const titleSelector = 'span.title[tabindex], [data-test-id^="cs-edit-entry-"]';
    const titles = () => [...scope.querySelectorAll(titleSelector)].filter(el=>visible(el) && !el.parentElement.closest(titleSelector));
    const titleOf = row => row.querySelector(titleSelector);
    const x = el => el.getBoundingClientRect().left;
    function nextTitle(row,list) {
      const title=titleOf(row);
      if (!title) return null;
      const i=list.indexOf(title);
      return i<0 ? null : list[i+1] || null;
    }
    function hasChildren(row,list) {
      const title=titleOf(row);
      const next=nextTitle(row,list);
      return !!(title && next && x(next)-x(title)>=10);
    }
    const rowKey = el => el.getAttribute('data-outlinename');
    const titleKey = el => el && `${el.getAttribute('data-test-id')||''}|${norm(el.textContent)}`;
    // The supplied triangle path points down in its own coordinates. Its
    // screen matrix includes rotations applied to the SVG or its ancestors.
    function direction(svg) {
      const shape=svg?.querySelector('g > path') || svg;
      const m=shape?.getScreenCTM?.();
      if (!m || !Number.isFinite(m.c) || !Number.isFinite(m.d)) return 'unknown';
      const horizontal=Math.abs(m.c), vertical=Math.abs(m.d);
      if (horizontal>0.001 && horizontal>vertical*1.6) return 'sideways';
      if (m.d>0.001 && vertical>horizontal*1.6) return 'down';
      return 'unknown';
    }
    function isClosed(el) {
      const trigger=el.parentElement;
      const row=el.closest(holder);
      const aria=trigger.getAttribute('aria-expanded') ?? row.getAttribute('aria-expanded');
      if (aria==='true') return false;
      if (aria==='false') return true;
      const facing=direction(el);
      if (facing==='sideways') return true;
      if (facing==='down') return false;
      return el.classList.contains('close') && !trigger.classList.contains('active') && ![...row.querySelectorAll(holder)].some(visible);
    }
    function levels(arrows) {
      const xs=[];
      const left = svg => svg.getBoundingClientRect().left;
      for (const x of arrows.map(left).sort((a,b)=>a-b)) if (!xs.length || x-xs.at(-1)>3) xs.push(x);
      return svg => {
        const row=svg.closest(holder);
        const aria=Number(row.closest('[aria-level]')?.getAttribute('aria-level'));
        if (Number.isInteger(aria) && aria>0) return aria;
        let nested=1;
        for (let p=row.parentElement;p && p!==scope;p=p.parentElement) {
          const header=p.querySelector(`:scope > ${holder}`);
          if (p.matches(holder) || (header && header!==row && !header.contains(row))) nested++;
        }
        const indent=xs.findIndex(x=>Math.abs(x-left(svg))<=3)+1;
        return Math.max(nested,indent);
      };
    }
    while (attempts<350 && Date.now()-start<20000) {
      if (location.href!==expectedUrl || !scope.isConnected || !search.isConnected || search.value.trim()) return `Stopped because the entry or Outline changed. ${opened} confirmed open.`;
      const arrows=branches(scope);
      const level=max===Infinity ? ()=>0 : levels(arrows);
      const beforeTitles=titles();
      const svg=arrows.find(el=>isClosed(el) && !tried.has(el.parentElement) && !triedKeys.has(branchId(el)) && (one || level(el)<max));
      if (!svg) {if (++quiet>=5) break; await sleep(100); continue;}
      quiet=0;attempts++;
      const trigger=svg.parentElement;
      tried.add(trigger);
      triedKeys.add(branchId(svg));
      const branch=svg.closest(holder);
      const branchKey=rowKey(branch);
      const index=[...scope.querySelectorAll(holder)].filter(el=>rowKey(el)===branchKey).indexOf(branch);
      const previousNext=titleKey(nextTitle(branch,beforeTitles));
      const previousDirection=direction(svg);
      trigger.click();
      let changed=false;
      for (let i=0;i<20;i++) {
        await sleep(60);
        if (location.href!==expectedUrl || !scope.isConnected || !search.isConnected || search.value.trim()) return `Stopped because the entry or Outline changed. ${opened} confirmed open.`;
        const current=branch.isConnected ? branch : [...scope.querySelectorAll(holder)].filter(el=>rowKey(el)===branchKey)[index];
        if (!current) continue;
        const currentTrigger=current.querySelector(':scope > span.icons.nested[tabindex]');
        const currentSvg=currentTrigger?.querySelector(':scope > svg.chevron');
        const afterTitles=titles();
        const next=nextTitle(current,afterTitles);
        const childAppeared=hasChildren(current,afterTitles) && titleKey(next)!==previousNext;
        const explicit=current.getAttribute('aria-expanded')==='true' || currentTrigger?.getAttribute('aria-expanded')==='true';
        const chevronOpened=!!currentSvg && (!currentSvg.classList.contains('close') || (previousDirection==='sideways' && direction(currentSvg)==='down'));
        if (childAppeared || explicit || chevronOpened) {changed=true;break;}
      }
      if (!changed) {
        unverified++;
        if (one) return 'One arrow was clicked, but expansion could not be verified. Check the Outline for newly visible child rows.';
        continue;
      }
      opened++;
      if (one) return 'Test passed: one branch opened. You can now try Expand all.';
    }
    const summary=`${opened} ${opened===1?'group':'groups'} confirmed open.${unverified ? ` ${unverified} attempted but not verified.` : ''}`;
    if (attempts>=350 || Date.now()-start>=20000) return `${summary} Safety limit reached. Click again to continue.`;
    if (!attempts) return `No collapsed arrows identified at this depth (${branches(scope).length} Outline arrows found).`;
    return summary;
  } finally {delete globalThis[key];}
}
