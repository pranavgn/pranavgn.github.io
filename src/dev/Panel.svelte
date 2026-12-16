<script>
  import { onDestroy } from 'svelte'
  import Graph from './Graph.svelte'
  import Field from './Field.svelte'
  import { sections } from './params'
  import { resetFields, fields, groupPath, base, breakpoint, edit, empty, equal, exportData, get, prefix, resolve, schema, validate } from './model'
  import { transitionControls } from './transitions'
  import { scroll } from '../lib/scroll'

  export let apply, playback, initial, changeTier
  let data = empty(), history = [], status = 'Local changes only', lastEdit
  let width = innerWidth, bp = breakpoint(), scoped = false, folded = false
  let tier = initial, paused = false, slow = false, hud=false, file, manual = ''
  $: motion=$scroll
  let active, progress
  const pair = { from:0, to:1 }
  const preview = transitionControls(pair,(key,p)=>{ active=key; progress=p })
  onDestroy(preview.stop)
  try {
    const saved = localStorage.getItem(schema)
    if (saved) load(saved)
  } catch (err) { status = err.message }

  $: size = scoped ? bp : ''
  $: values = resolve(data.overrides,size)
  $: apply(resolve(data.overrides,bp))
  $: playback(slow,paused)
  $: preview.sync(pair)
  function resize() {
    width = innerWidth
    bp = breakpoint()
  }
  function save() {
    manual = ''
    try {
      localStorage.setItem(schema,JSON.stringify({schema,baseConfigHash:__DESIGN_HASH__,...data}))
      status = 'Saved on this device'
    } catch { status = 'Storage unavailable. Export to save.' }
  }
  function commit(next,key) {
    if (equal(next,data)) return
    if (!key || lastEdit !== key) history = [...history.slice(-49),data]
    lastEdit = key
    data = next
    save()
  }
  function undo() {
    lastEdit = null
    data = history.at(-1)
    history = history.slice(0,-1)
    save()
  }
  function change(path,v) {
    try {
      commit({...data, overrides:edit(data.overrides,size,path,v)},prefix(size)+path)
    } catch (err) { status=err.message; data={...data} }
  }
  function reset(name) {
    try {
      const overrides = resetFields(data.overrides,size,name,values)
      const next = validate({...data,overrides,schema})
      commit(next)
    } catch (err) { status = err.message }
  }
  function mark(path,yes) {
    commit({...data,bake:yes?[...data.bake,path]:data.bake.filter(k=>k!==path)})
  }
  function load(text,importing=false) {
    const json = JSON.parse(text)
    const next = validate(json)
    if (importing) { preview.stop(); commit(next) }
    else data = next
    if (json.baseConfigHash !== __DESIGN_HASH__) status = 'Different base design. Check imported values.'
  }
  async function read() {
    try { if (file.files[0]) load(await file.files[0].text(),true) }
    catch (err) { status = 'Import failed. '+err.message }
    file.value = ''
  }
  const serialize = ()=>JSON.stringify(exportData(data),null,2)
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([serialize()],{type:'application/json'}))
    a.download = 'pranavgn-design-overrides.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  async function copy() {
    const json = serialize()
    try { await navigator.clipboard.writeText(json); status = 'Copied JSON' }
    catch { manual = json; status = 'Select and copy the JSON below' }
  }
</script>

<svelte:window on:resize={resize} on:change={()=>lastEdit=null} on:pointerup={()=>lastEdit=null} />
<aside id="tuner" data-lenis-prevent aria-label="Design controls" class:folded>
  <button class="handle" aria-expanded={!folded} on:click={()=>folded=!folded}>
    <strong>Design</strong> {width}px · {bp} <span>{folded?'＋':'−'}</span>
  </button>
  <div hidden={folded}>
    <div class="row toolbar">
      <select aria-label="Edit scope" bind:value={scoped}>
        <option value={false}>All sizes</option><option value={true}>This breakpoint only</option>
      </select>
      <button on:click={undo} disabled={!history.length}>Undo</button>
      <button on:click={download}>Export JSON</button>
    </div>
    <div class="content">
      {#if hud}<Graph size={bp}/><div class="hud">{motion.flips} direction flips / {values.dev.directionWindowMs} ms {#if motion.jitter}<strong>JITTER WARNING</strong>{/if}</div>{/if}
      <div class="row">
        <select aria-label="Tier" bind:value={tier} on:change={e=>changeTier(e.target.value)}>
          {#each ['auto','a','b','c'] as t}<option value={t}>Tier {t.toUpperCase()}</option>{/each}
        </select>
        <label><input type="checkbox" bind:checked={slow}/> Slow ×0.25</label>
        <label><input type="checkbox" bind:checked={paused}/> Pause</label>
        <label><input type="checkbox" bind:checked={hud}/> Scroll HUD</label>
      </div>
      {#if active}<button class="exit" on:click={preview.stop}>Exit preview · {active}</button>{/if}
      {#each Object.entries(sections) as [section,names]}
        <details>
          <summary>{section}</summary>
          {#each names as name}
            {@const path = groupPath(name)}
            <details>
              <summary>{name}</summary>
              {#if base.transitions[name]}
                <div class="row">
                  <select aria-label="From" bind:value={pair.from}>
                    {#each sections.Pages as page,i}<option value={i}>From {page}</option>{/each}
                  </select>
                  <select aria-label="To" bind:value={pair.to}>
                    {#each sections.Pages as page,i}<option value={i}>To {page}</option>{/each}
                  </select>
                </div>
                <div class="row">
                  <button on:click={()=>preview.play(name)}>Preview</button>
                  <input aria-label="Scrub" type="range" min="0" max="1" step=".001"
                    value={active===name?progress:0} on:input={e=>preview.scrub(name,+e.target.value)}/>
                </div>
              {/if}
              {#each Object.entries(fields(name,values)) as [label,field] (field.path)}
                <Field {label} {field} value={get(values,field.path)} change={v=>change(field.path,v)}/>
              {/each}
              <div class="row">
                <label><input type="checkbox" checked={data.bake.includes(path)} on:change={e=>mark(path,e.target.checked)}/> Bake this</label>
                <button on:click={()=>reset(name)}>Reset group</button>
              </div>
            </details>
          {/each}
        </details>
      {/each}
      <label>Notes
        <textarea rows="3" placeholder="Describe anything the controls can’t express" value={data.notes}
          on:input={e=>commit({...data,notes:e.target.value},'notes')}></textarea>
      </label>
      <input hidden type="file" accept=".json,application/json" bind:this={file} on:change={read}/>
      <div class="row">
        <button on:click={()=>file.click()}>Import JSON</button>
        <button on:click={copy}>Copy JSON</button>
        <button on:click={()=>{preview.stop();commit(empty())}}>Reset all</button>
      </div>
      {#if manual}<textarea readonly aria-label="Export JSON" value={manual}></textarea>{/if}
    </div>
    <div role="status">{Object.keys(data.overrides).length} {Object.keys(data.overrides).length===1?"edit":"edits"} · {status}</div>
  </div>
</aside>

<style>
  #tuner {
    position:fixed; right:12px; top:max(var(--hit),var(--bar)); z-index:1000; width:min(360px,100%);
    font:13px/1.4 system-ui,sans-serif; text-transform:none; letter-spacing:normal;
    color:#f6f6f4; background:#18191c; color-scheme:dark; accent-color:#c5ed95;
    padding:0 12px; border-radius:12px; box-shadow:0 6px 30px #0005;
  }
  .content { overflow:auto; overscroll-behavior:contain; max-height:calc(100dvh - var(--hit) - 174px); padding:6px 0 }
  .row, #tuner :global(.field), .handle { display:flex; align-items:center; justify-content:space-between; gap:6px; min-height:38px }
  .row { flex-wrap:wrap }
  .toolbar select { flex:1; width:0 }
  .handle { width:100%; padding:0; background:none; color:#c5ed95 }
  summary { cursor:pointer; padding:12px 0; font-weight:600 }
  details { border-top:1px solid #393b40 }
  details details { margin-left:10px; padding-bottom:4px }
  #tuner :global(:is(button,select,textarea,input)) { font:inherit; text-transform:none; letter-spacing:normal; color:inherit; min-width:0 }
  button:not(.handle), #tuner :global(select), textarea, #tuner :global(input[type=number]) {
    padding:7px; border-radius:6px; border:0; background:#303237;
  }
  button:disabled { opacity:.45 }
  #tuner :global(input[type=range]) { flex:1; width:0 }
  #tuner :global(.field span) { min-width:28%; overflow-wrap:anywhere }
  #tuner :global(output) { min-width:54px; text-align:right; font-variant-numeric:tabular-nums }
  #tuner :global(input[type=number]) { display:block; width:100% }
  #tuner :global(.field label) { flex:1; min-width:0 }
  #tuner :global(input[type=checkbox]) { vertical-align:middle; width:18px; height:18px }
  .hud{padding:6px 0;color:#c5ed95}
  textarea { width:100%; resize:vertical; margin-top:4px }
  [role=status] { color:#c5ed95; padding:8px 0; overflow-wrap:anywhere; max-height:48px; overflow:auto }
  .exit { position:sticky; top:0; width:100%; z-index:1 }
  @media(max-width:768px) {
    #tuner { top:auto; bottom:0; right:0; width:100%; border-radius:14px 14px 0 0; padding-bottom:env(safe-area-inset-bottom) }
    .content { max-height:min(40dvh,calc(100dvh - 162px - env(safe-area-inset-bottom))) }
    #tuner :global(.field), button, .row { min-height:44px }
    #tuner :global(input[type=number]), textarea { font-size:16px }
  }
</style>
