<script>
  import { clampPattern } from './model'
  export let label, field, value, change
  const hex = color => color.length === 4 ? '#'+[...color.slice(1)].map(c=>c+c).join('') : color
  function replace(index,v) {
    const copy = [...value]
    copy[index] = v
    change(copy)
  }
  function typeSize(index,v) {
    const parts = value.match(clampPattern).slice(1)
    parts[index] = v
    change('clamp('+parts[0]+'px, '+parts[1]+'vw, '+parts[2]+'px)')
  }
</script>

<div class="field" data-path={field.path}>
  <span>{label}</span>
  {#if field.type === 'number'}
    <input type="range" aria-label={label} min={field.min} max={field.max} step={field.step} {value}
      on:input={e=>change(+e.target.value)} />
    <output>{value}</output>
  {:else if field.type === 'bool'}
    <input type="checkbox" aria-label={label} checked={value} on:change={e=>change(e.target.checked)} />
  {:else if field.type === 'color'}
    <input type="color" aria-label={label} value={hex(value)} on:input={e=>change(e.target.value)} />
  {:else if field.type === 'colors'}
    {#each value as color,i}
      <input type="color" aria-label={label+' '+(i+1)} value={hex(color)} on:input={e=>replace(i,e.target.value)} />
    {/each}
  {:else if field.type === 'clamp'}
    {#each value.match(clampPattern).slice(1) as part,i}
      <label>{['min px','vw','max px'][i]}
        <input type="number" min="0" step=".01" value={part}
          on:input={e=>e.target.value && typeSize(i,e.target.value)} />
      </label>
    {/each}
  {:else}
    <select aria-label={label} value={Array.isArray(value)?'Custom':value}
      on:change={e=>change(e.target.value==='Custom'?[.25,.1,.25,1]:e.target.value)}>
      {#each field.options as option}<option>{option}</option>{/each}
      {#if field.type==='bezier'}<option>Custom</option>{/if}
    </select>
  {/if}
</div>
{#if field.type==='bezier' && Array.isArray(value)}
  <div class="field">
    {#each value as v,i}
      <label>{['x1','y1','x2','y2'][i]}
        <input type="number" min="0" max="1" step=".01" value={v}
          on:input={e=>e.target.value && replace(i,+e.target.value)} />
      </label>
    {/each}
  </div>
{/if}
