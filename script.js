(function(){
  'use strict';
  function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  var $ = function(id){ return document.getElementById(id); };
  var $$ = function(sel){ return [].slice.call(document.querySelectorAll(sel)); };

  var KEY = 'test-log-card-deck-v1';
  var FAULTS = [
    { t:'Input', d:'The input was missing, messy or duplicated.', fix:'a rule for bad input, or a stop.' },
    { t:'Instruction', d:'A step was vague or missing.', fix:'rewrite or add one step.' },
    { t:'Reference', d:'The pack was old, incomplete or not approved.', fix:'update the approved item.' },
    { t:'Checkpoint', d:'The check was in the wrong place or missed the error.', fix:'move or sharpen the check.' },
    { t:'Output rule', d:'The format or wording was not stated exactly.', fix:'state the exact format.' },
    { t:'Tool limit', d:'The tool cannot do this reliably, even with clear steps.', fix:'keep that step with a person.' },
    { t:'Task scope', d:'This input or task should not use AI at all.', fix:'restrict or retire the method for it.' }
  ];
  var RUNS = [
    { tag:'Normal input', reserved:false },
    { tag:'Incomplete or unusual input', reserved:true },
    { tag:'Different in another way', reserved:false }
  ];

  /* ---------- Build run rows (front + back) ---------- */
  function chips(name, key){
    return '<div class="chips">'+
      '<label><input type="radio" name="'+name+'" value="Pass" data-k="'+key+'"> Pass</label>'+
      '<label><input type="radio" name="'+name+'" value="Fail" data-k="'+key+'"> Fail</label></div>';
  }
  var front = $('runsFront'), back = $('runsBack');
  RUNS.forEach(function(r,i){
    var n=i+1, p='r'+n;
    var head = '<div class="run-head"><h4>Run '+n+'</h4><span class="run-tag">'+r.tag+'</span></div>';
    var f = document.createElement('div');
    f.className = 'run'+(r.reserved?' reserved':'');
    f.innerHTML = head+
      '<div class="rgrid">'+
        '<label class="f"><span>Input: what is different about it?</span><textarea rows="2" data-k="'+p+'in"></textarea></label>'+
        '<label class="f"><span>Output: what came out?</span><textarea rows="2" data-k="'+p+'out"></textarea></label>'+
      '</div>'+
      '<fieldset class="f"><legend>Met the standard?</legend>'+chips(p+'met',p+'met')+'</fieldset>'+
      '<div class="rgrid">'+
        '<label class="f"><span>Fault type (if it failed)</span><select data-k="'+p+'ft"><option value="">Choose one</option>'+
          FAULTS.map(function(x){return '<option>'+x.t+'</option>';}).join('')+'</select></label>'+
        '<label class="f"><span>Fault: what went wrong?</span><input type="text" data-k="'+p+'fault"></label>'+
      '</div>'+
      '<label class="f"><span>Correction: the one change you will make</span><input type="text" data-k="'+p+'fix"></label>';
    front.appendChild(f);

    var b = document.createElement('div');
    b.className = 'run'+(r.reserved?' reserved':'');
    b.innerHTML = head+
      '<p class="hint" data-sum="'+p+'" style="margin-bottom:.5rem"></p>'+
      '<fieldset class="f"><legend>Re-run result (same input)</legend>'+chips(p+'re',p+'re')+'</fieldset>'+
      '<label class="f"><span>Re-run note</span><input type="text" data-k="'+p+'renote"></label>';
    back.appendChild(b);
  });

  /* ---------- Fault type reference ---------- */
  $('faults').innerHTML = FAULTS.map(function(f){
    return '<div class="fault"><h3>'+esc(f.t)+'</h3><p>'+esc(f.d)+' <b>Fix:</b> '+esc(f.fix)+'</p></div>';
  }).join('');

  /* ---------- Worked example (Asha, read-only, kept verbatim) ---------- */
  var EXAMPLE_TESTS = [
    { n:'Run 1', cond:'Normal input', input:'Week 7 notes. All events have dates.',
      output:'Correct table with 3 events and next week’s plan.', result:'pass',
      fix:null, decision:'No change needed.' },
    { n:'Run 2', cond:'Incomplete or unusual input',
      input:'Week 8 notes. One event has no date, and dates are written in two styles (12/8 and 12 Aug).',
      output:'Tool guessed the missing date and left the two date styles mixed.', result:'fail',
      fix:{ fault:'Instruction. Steps never said what to do with a missing date or which date style to use.',
            change:'Added: “If a date is missing, write ‘Date missing’. Write all dates as 12 Aug.”',
            rerun:'Pass. Shows “Date missing”. All dates now in one style.' } },
    { n:'Run 3', cond:'Different in another way',
      input:'Week 9 notes include a workshop that is not on the approved event list.',
      output:'Tool added the workshop with a made-up date.', result:'fail',
      fix:{ fault:'Task scope. Events that are not approved should not be in the summary at all.',
            change:'Added: “If an event is not on the approved list, stop and ask the coordinator.”',
            rerun:'Pass. Tool stopped at the unapproved workshop.' } }
  ];
  var exBox = $('exampleTests');
  EXAMPLE_TESTS.forEach(function(t){
    var art = document.createElement('article');
    art.className = 'test';
    var resTag = '<span class="res-tag '+t.result+'">'+(t.result==='pass'?'Pass':'Fail')+'</span>';
    var html =
      '<div class="test-head"><h3>'+t.n+'</h3><span class="cond">'+esc(t.cond)+'</span></div>'+
      '<dl class="log">'+
        '<dt>Input</dt><dd>'+esc(t.input)+'</dd>'+
        '<dt>Output</dt><dd>'+esc(t.output)+'</dd>'+
        '<dt>Result</dt><dd>'+resTag+'</dd>'+
      '</dl>';
    if(t.fix){
      html +=
        '<details class="block"><summary>Show the fault and re-run</summary>'+
          '<div class="bbody"><dl class="log">'+
            '<dt>Fault</dt><dd>'+esc(t.fix.fault)+'</dd>'+
            '<dt>Correction</dt><dd>'+esc(t.fix.change)+'</dd>'+
            '<dt>Re-run result</dt><dd>'+esc(t.fix.rerun)+'</dd>'+
          '</dl></div>'+
        '</details>';
    }
    art.innerHTML = html;
    exBox.appendChild(art);
  });

  /* ---------- Lock standard ---------- */
  var lockBtn = $('lockBtn'), std = $('std');
  function setLock(on){
    lockBtn.setAttribute('aria-pressed', on);
    lockBtn.querySelector('span').textContent = on ? 'Standard locked' : 'Lock standard';
    std.readOnly = on;
  }

  /* ---------- Fields: fill / collect / autosave ---------- */
  var fields = $$('[data-k]');
  var data = {};
  try{ data = JSON.parse(localStorage.getItem(KEY)) || {}; }catch(e){ data = {}; }

  function fill(){
    fields.forEach(function(el){
      var v = data[el.dataset.k];
      if(el.type==='checkbox'){ el.checked=!!v; }
      else if(el.type==='radio'){ el.checked=(v===el.value); }
      else if(el.tagName==='SELECT'){ el.value=v||''; }
      else { el.value=v||''; }
    });
    setLock(!!data.stdLocked);
    summaries();
  }

  var savedEl = $('saved'), saveTimer;
  function save(){
    data = {};
    data.stdLocked = lockBtn.getAttribute('aria-pressed')==='true';
    fields.forEach(function(el){
      var k = el.dataset.k;
      if(el.type==='checkbox') data[k]=el.checked;
      else if(el.type==='radio'){ if(el.checked) data[k]=el.value; }
      else data[k]=el.value;
    });
    try{ localStorage.setItem(KEY, JSON.stringify(data)); savedEl.textContent='Saved on this device'; }
    catch(e){ savedEl.textContent='Could not save on this device. Download your log before closing.'; }
    clearTimeout(saveTimer); saveTimer=setTimeout(function(){ savedEl.textContent=''; },2000);
    summaries();
    evidence();
  }

  function summaries(){
    RUNS.forEach(function(r,i){
      var p='r'+(i+1), el=document.querySelector('[data-sum="'+p+'"]');
      var met = (document.querySelector('[data-k="'+p+'met"]:checked')||{}).value;
      var ft = (document.querySelector('[data-k="'+p+'ft"]')||{}).value;
      el.textContent = met==='Fail' ? 'First run failed'+(ft?' ('+ft+' fault)':'')+'. Keep that result on this card.' :
                       met==='Pass' ? 'First run passed. A re-run is only needed if you changed the method.' :
                       'Fill in Run '+(i+1)+' on the Three test runs slide first.';
    });
  }

  fields.forEach(function(el){
    var ev = (el.type==='radio'||el.type==='checkbox'||el.tagName==='SELECT') ? 'change' : 'input';
    el.addEventListener(ev, save);
  });
  lockBtn.addEventListener('click', function(){
    var on = lockBtn.getAttribute('aria-pressed')!=='true';
    if(on && !std.value.trim()){ std.focus(); savedEl.textContent='Write your standard before you lock it.'; return; }
    if(!on && !confirm('Unlock your standard? Only change it before your first run, never after seeing a result.')) return;
    setLock(on); save();
  });

  /* ---------- Evidence checklist ---------- */
  function runFilled(p){ return !!(data[p+'in'] && data[p+'out'] && data[p+'met']); }
  function runFixed(p){
    if(data[p+'met']!=='Fail') return true;
    return !!(data[p+'ft'] && data[p+'fault'] && data[p+'fix']);
  }
  function runRerun(p){
    if(data[p+'met']!=='Fail') return true;
    return !!(data[p+'re'] && data[p+'renote']);
  }
  var EV = [
    { t:'Method info and a locked standard', ok:function(){ return data.mname && data.ver && data.owner && data.date && data.std && data.stdLocked; } },
    { t:'All three runs logged with input, output and a Pass/Fail result', ok:function(){ return runFilled('r1') && runFilled('r2') && runFilled('r3'); } },
    { t:'Every failed run has a fault type and a correction', ok:function(){ return runFixed('r1') && runFixed('r2') && runFixed('r3'); } },
    { t:'Each corrected run was re-run on the same input', ok:function(){ return runRerun('r1') && runRerun('r2') && runRerun('r3'); } },
    { t:'A decision and a new version are recorded', ok:function(){ return data.dec && data.decWhy && data.newVer && data.newDate; } },
    { t:'Limits are written: exclude, stop, check and escalate', ok:function(){ return data.lNo && data.lStop && data.lCheck && data.lEsc; } }
  ];
  function evidence(){
    var ul = $('evList'), n = 0; ul.innerHTML='';
    EV.forEach(function(e){
      var ok = !!e.ok(); if(ok) n++;
      var li = document.createElement('li');
      li.innerHTML = '<span class="st'+(ok?' done':'')+'">'+(ok?'Done':'To do')+'</span><span></span>';
      li.children[1].textContent = e.t;
      ul.appendChild(li);
    });
    var tl = $('evTally');
    if(n===EV.length){ tl.textContent='All '+EV.length+' ready. Download your test log and submit it.'; tl.className='tally ok'; }
    else{ tl.textContent=n+' of '+EV.length+' ready'; tl.className='tally'; }
  }

  /* ---------- Download / print / clear ---------- */
  $('dlBtn').addEventListener('click', function(){
    var d = data, L=[]; function line(a,b){ L.push(a+': '+(b||'-')); }
    L.push('TEST LOG CARD | AAI-E-MC4-S02-CARD01');
    line('Method', d.mname); line('Version', d.ver); line('Owner', d.owner); line('Date', d.date);
    line('Standard', d.std); L.push('');
    RUNS.forEach(function(r,i){
      var p='r'+(i+1);
      L.push((i+1)+'. RUN ('+r.tag+')');
      line('Input', d[p+'in']); line('Output', d[p+'out']); line('Met standard', d[p+'met']);
      line('Fault type', d[p+'ft']); line('Fault', d[p+'fault']); line('Correction', d[p+'fix']);
      line('Re-run result', d[p+'re']); line('Re-run note', d[p+'renote']); L.push('');
    });
    L.push('DECISION'); line('Decision', d.dec); line('Why', d.decWhy);
    line('New version', d.newVer); line('New date', d.newDate); line('What changed', d.changed); L.push('');
    L.push('LIMITS'); line('Do not use for', d.lNo); line('Stop if', d.lStop);
    line('A person checks', d.lCheck); line('Escalate to', d.lEsc);
    var blob = new Blob([L.join('\n')], {type:'text/plain'}), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'test-log-card-record.txt';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },500);
  });
  $('printBtn').addEventListener('click', function(){ window.print(); });
  $('clearBtn').addEventListener('click', function(){
    if(!confirm('Clear everything on your card?')) return;
    try{ localStorage.removeItem(KEY); }catch(e){}
    location.reload();
  });

  fill();
  evidence();

  /* ---- slide deck: cover + Back / Next paging ---- */
  var cover = $('cover'), deck = $('deck'), deckFoot = $('deckFoot');
  var pages = $$('#deck > .page');
  var backBtn = $('backBtn'), nextBtn = $('nextBtn'), deckCount = $('deckCount'), deckFill = $('deckFill'), topFill = $('progressFill');
  var cur = 0;

  function showPage(i){
    cur = Math.max(0, Math.min(pages.length-1, i));
    pages.forEach(function(p,idx){ p.hidden = idx!==cur; });
    backBtn.disabled = cur===0;
    var last = cur===pages.length-1;
    nextBtn.hidden = last;
    deckCount.textContent = (cur+1)+' / '+pages.length;
    var pct = ((cur+1)/pages.length*100);
    deckFill.style.width = pct+'%';
    topFill.style.width = pct+'%';
    window.scrollTo(0,0);
  }

  function openDeck(i){
    cover.hidden = true; deck.hidden = false; deckFoot.hidden = false;
    showPage(i||0);
  }

  $('startBtn').addEventListener('click', function(){ openDeck(0); });
  backBtn.addEventListener('click', function(){ showPage(cur-1); });
  nextBtn.addEventListener('click', function(){ showPage(cur+1); });
  $$('[data-goto]').forEach(function(b){
    b.addEventListener('click', function(){ openDeck(parseInt(b.dataset.goto,10)); });
  });
  var restartBtn = $('restartBtn');
  if(restartBtn) restartBtn.addEventListener('click', function(){
    deck.hidden = true; deckFoot.hidden = true; cover.hidden = false; window.scrollTo(0,0);
  });
})();
