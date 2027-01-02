import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';

const preview = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const quickService = readFileSync(new URL('../supabase/functions/quick-service/index.ts', import.meta.url), 'utf8');

test('V17 Pages deployment includes locale packs and uses app-relative locale URLs', () => {
  assert.ok(preview.includes("new URL('./locales/manifest.v14.5.0-rc.6.json',document.baseURI)"));
  assert.ok(preview.includes("new URL('./locales/'+filename,document.baseURI)"));
  assert.ok(!preview.includes("new URL('../locales/"));
  const workflow = readFileSync(new URL('../.github/workflows/deploy-v15-browser-preview.yml', import.meta.url), 'utf8');
  assert.ok(workflow.includes("'locales/**'"));
  assert.ok(workflow.includes('cp locales/manifest.v14.5.0-rc.6.json'));
  assert.ok(workflow.includes('aibosx-pages/favicon.svg'));
});

test('SheriCeri spoken name is normalized without changing written branding', () => {
  assert.match(preview, /out=out\.replace\(\/\\bSheriCeri\\b\/gi,'Sherry Cherry'\)/);
  assert.match(quickService, /pronounced in English exactly “Sherry Cherry” \(two words\)/);
  assert.match(quickService, /NAME AND PRONUNCIATION — MANDATORY, EVERY TURN/);
});

test('spoken output removes formatting while preserving sentence punctuation', () => {
  for (const token of [
    'Speak the content, not Markdown',
    'replace(/https?:',
    'percent',
    'Sherry Cherry'
  ]) assert.ok(preview.includes(token), 'Missing speech-cleanup behavior: ' + token);
  assert.match(preview, /replace\(\/\\.{3,}\/g,'\.'\)/);
  assert.match(preview, /replace\(\/\[;:\]\+\/g,','\)/);
});

test('English voice selection pins the approved voice but retains fallback ranking', () => {
  assert.ok(preview.includes('Microsoft Ava Multilingual Online (Natural) - English (United States)'.toLowerCase()));
  assert.match(preview, /const qualityRank=v=>/);
});

test('SheriCeri backend guidance covers all four selected languages', () => {
  for (const language of ['KINYARWANDA', 'FRENCH', 'KISWAHILI', 'ENGLISH']) {
    assert.ok(quickService.includes('LANGUAGE REQUIREMENT — ' + language));
  }
  assert.ok(quickService.includes('CONVERSATIONAL CONNECTION — NATURAL, CONTEXTUAL INTERJECTIONS'));
});

test('emotional interjections are contextual and never forced', () => {
  assert.match(quickService, /Use zero or one in most replies/);
  assert.match(quickService, /Never celebrate bad news, losses, mistakes, distress/);
  assert.match(quickService, /Never use interjections to pretend to have human experiences or feelings/);
});


test('all four SheriCeri voice languages remain selectable in both voice surfaces', () => {
  for (const id of ['shericeriLang', 'sheriHeroLang']) {
    const start = preview.indexOf('id="' + id + '"');
    assert.ok(start >= 0, 'Missing language selector ' + id);
    const end = preview.indexOf('</select>', start);
    const selector = preview.slice(start, end);
    for (const locale of ['en-US', 'fr-FR', 'rw-RW', 'sw-KE']) {
      assert.ok(selector.includes('value="' + locale + '"'), id + ' is missing ' + locale);
    }
    assert.doesNotMatch(selector, /<option[^>]*disabled/);
  }
});

test('Realtime beta is opt-in and keeps the standard offline voice route', () => {
  assert.ok(preview.includes('id="shericeriRealtimeBtn"'));
  assert.ok(preview.includes('id="sheriHeroRealtimeBtn"'));
  assert.ok(preview.includes('function startShericeriRealtime()'));
  assert.ok(preview.includes('function stopShericeriRealtime(message)'));
  assert.ok(preview.includes('Your existing offline Shericeri remains available'));
  assert.ok(preview.includes('/functions/v1/shericeri-realtime-session'));
  assert.ok(preview.includes('echoCancellation:true'));
  assert.ok(preview.includes('noiseSuppression:true'));
});


test('packaged V17 browser entry has syntactically valid inline JavaScript', () => {
  const scripts = [...preview.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let checked = 0;
  for (const match of scripts) {
    const attributes = match[1] || '';
    if (/\bsrc\s*=|application\/ld\+json|application\/json/i.test(attributes)) continue;
    new Script(match[2], { filename: 'preview-live/index.html:inline-script-' + checked });
    checked++;
  }
  assert.ok(checked > 0, 'No inline application scripts were checked');
});


test('plain-text fallback retains progressive English first-sentence speech', () => {
  assert.ok(preview.includes('const progressiveEnglishSpeech=/^en/i.test(currentShericeriLang())&&!effectiveWebSearch'));
  assert.ok(preview.includes('firstEnglishSentenceQueued=true;'));
  assert.ok(preview.includes('if(!progressiveEnglishSpeech||!firstEnglishSentenceQueued)buffer=fullAnswer;'));
});

test('spoken currency names follow the merchant currency and selected voice language', () => {
  assert.ok(preview.includes('function sheriSpokenCurrencyLabel(currency,lang)'));
  assert.ok(preview.includes("RWF:{en:'Rwandan francs',rw:\"amafaranga y'u Rwanda\",fr:'francs rwandais',sw:'faranga za Rwanda'}"));
  assert.ok(preview.includes('const spokenCurrency=sheriSpokenCurrencyLabel(currency,lang)'));
});

test('first-audio diagnostics are captured once per turn, not overwritten by later chunks', () => {
  assert.ok(preview.includes('let sheriFirstAudibleTurnId=0;'));
  assert.ok(preview.includes('if(!sheriTtsQueuedAt)sheriTtsQueuedAt=performance.now();'));
  assert.ok(preview.includes('else if(sheriFirstAudibleTurnId!==turnId)'));
  assert.ok(preview.includes('Session mic ready → first audible response'));
});

test('mood classification is passed into conversational delivery instructions', () => {
  assert.ok(quickService.includes('const conversationDelivery ='));
  assert.ok(quickService.includes('SUPPORTIVE: acknowledge the difficulty'));
  assert.ok(quickService.includes('Use recent dialogue to understand mood and intent'));
  assert.ok(quickService.includes('conversationDelivery +'));
  assert.ok(quickService.includes('i am struggling'));
});

test('all eight emotional expression categories are represented across the four language banks', () => {
  for (const locale of ['en', 'rw', 'fr', 'sw']) {
    assert.ok(quickService.includes(locale + ': "'), 'Missing interjection bank for ' + locale);
  }
  for (const category of ['ACTIVE LISTENING', 'WARMTH', 'EMPATHY', 'JOY', 'SURPRISE', 'RELIEF', 'FRUSTRATION', 'ENCOURAGEMENT']) {
    assert.ok(quickService.includes(category), 'Missing expression category: ' + category);
  }
  for (const phrase of ['Of course', 'Absolutely', 'No doubt', 'Obviously', 'Yoo disi', 'Ihangane', 'Hongera', 'Ouf', 'Quelle galère', 'Twende kazi']) {
    assert.ok(quickService.includes(phrase), 'Missing conversational expression: ' + phrase);
  }
  assert.ok(quickService.includes('Do not repeat an expression used in the immediately preceding assistant reply'));
  assert.ok(quickService.includes('Use zero or one interjection in most replies'));
  assert.ok(quickService.includes('examples only; choose idiomatically, never recite the bank'));
  assert.ok(quickService.includes('Rallying expressions should encourage without pressuring'));
});

test('SheriCeri produces separate speech and display answers without sacrificing exact figures', () => {
  assert.ok(quickService.includes('DUAL-CHANNEL RESPONSE FORMAT'));
  assert.ok(quickService.includes('The spoken section must be shorter than the display section'));
  assert.ok(quickService.includes('Preserve all source facts and ensure both sections agree exactly wherever they overlap'));
  assert.ok(quickService.includes('ensure both sections agree exactly wherever they overlap'));
  assert.ok(quickService.includes('never output digits in the spoken TTS channel'));
  assert.ok(quickService.includes('max_tokens: plan.complexity === "complex" ? 360 : 240'));
});


test('original 29 December multilingual phrase bank is preserved in full', () => {
  const originalPhrases = [
    // Active listening and agreement
    'Mhm','Uh-huh','Yeah','Right','Exactly','Totally','Aha','Indeed',
    'Ego','Yego','Eeh','Mmm','Cyane','Cyane rwose','Koko','Niko bimeze','Ahaa',
    'Ouais','Oui','Mmh','Carrément','Grave','Tout à fait','Voilà',
    'Ee','Naam','Ndiyo','Sawa','Sawasawa','Kweli','Kabisa','Ewaa',
    // Warmth, affection and greeting
    'Aww','Aw','Hey','Cheers','Bless you','Yoo','Yoooh','Cheri','Sheri','Nshuti','Karibu','Urakoze','Murakoze',
    'Coucou','Chéri','Chérie','Mon ami','Bienvenue','Santé','Bisous','Asante','Rafiki','Mpenzi','Mungu akubariki','Shikamoo','Marahaba',
    // Empathy, sympathy and comfort
    'Oh no','Oh dear','Poor thing','Alas','Bummer','Yoo disi','Ihangane','Mwihangane','Pole','Mbabarira','Ayiwe',
    'Oh là là','Pauvre chou','Courage','Bon courage','Désolé','Mince','Dommage','Poleni','Maskini','Makiwa','Samahani','Kumradhi','Haidhuru',
    // Joy, celebration and praise
    'Yay','Hooray','Bravo','Awesome','Kudos','Amazing','Wooo','Yeee','Ni byiza','Byiza cyane','Komera','Imana ishimwe',
    'Youpi','Hourra','Chapeau','Génial','Super','Formidable','Oyee','Heko','Hongera','Pongezi','Safi','Poa','Shabashi','Vyema',
    // Surprise and disbelief
    'Whoa','Wow','No way','Really','Seriously','Goodness','Eeeh','Ewana','Mana yanjye','Koko se','Harya','Yewe',
    'Waouh','Quoi','Sans blague','Sérieux','Mon Dieu','Tiens','Lo','Ala','Jamani','Aisee','Kumbe','Eti','Lahaula','Do',
    // Relief and soothing
    'Phew','Whew','Thank God','Thank goodness','Easy','Shh','Huuh','Nta kibazo','Tuza','Gahoro','Shhh','Buretse',
    'Ouf','Dieu merci',"T'inquiète",'Doucement','Chut','Allez','Afadhali','Hamna shida','Tulia','Polepole','Kimya','Basi',
    // Playful venting and hesitation
    'Ugh','Argh','Gah','Ouch','Ow','Oops','Whoops','Uh-oh','Darn','Dang','Drat','Shoot','Fudge','Shucks','Ahem','Um','Uh','Well','Meh','Pfft','Yuck','Eww',
    'Ayi','Orororo','Uuuh','Oya da','Biteye isoni','Sha','Wa mugani',
    'Oups','Bof','Pff','Roh','Beurk','Pouah','Euh','Ben','Eh bien','Bref',
    "Ebu",'Hebu',"Ng'o",'Yaani','Khaa','Hasha','La hasha'
  ];
  for (const phrase of originalPhrases) {
    assert.ok(quickService.includes(phrase), 'Original 29 December expression missing: ' + phrase);
  }
});


test('SheriCeri spoken narration answers the user instead of reading the interface', () => {
  assert.ok(quickService.includes('The spoken section must be shorter than the display section'));
  assert.ok(quickService.includes("Never read menu or button labels, field names, headings"));
  assert.ok(quickService.includes('spoken section must be shorter than the display section'));
  assert.ok(quickService.includes('display section must add useful detail the spoken section omits'));
  assert.ok(quickService.includes('Preserve all source facts and ensure both sections agree exactly wherever they overlap'));
});

test('SheriCeri returns distinct spoken and display channels in one streamed model response', () => {
  for (const marker of ['[[SHERI_SPOKEN]]','[[/SHERI_SPOKEN]]','[[SHERI_DISPLAY]]','[[/SHERI_DISPLAY]]']) {
    assert.ok(quickService.includes(marker), 'Backend channel contract missing ' + marker);
    assert.ok(preview.includes(marker), 'Client channel parser missing ' + marker);
  }
  assert.ok(preview.includes("channelMode==='spoken'"));
  assert.ok(preview.includes("channelMode==='display'"));
  assert.ok(preview.includes("sheriCommitAssistantHistory(thisTurnId,fullAnswer.trim())"), 'Only the display answer is committed to conversation history');
  assert.ok(preview.includes('format fallback used; no answer discarded'));
  assert.ok(preview.includes('const dualStart='), 'The dual channel uses one existing response stream');
});


test('SheriCeri financial context separates today, quarter-to-date and lifetime totals', () => {
  assert.ok(preview.includes('function sheriPeriodFinanceSnapshot(now=new Date())'));
  assert.ok(quickService.includes('periodFinance.today'));
  assert.ok(quickService.includes('periodFinance.quarterToDate'));
  assert.ok(preview.includes('allTime:'));
  assert.ok(preview.includes('salesMissingCostCount'));
  assert.ok(preview.includes('estimatedNetProfit'));
});

test('SheriCeri profit explanations use one reconciled accounting basis', () => {
  assert.ok(preview.includes('profitCalculation:ledgerProfitSnapshot?'));
  assert.ok(preview.includes("basis:'accounting_ledger'"));
  assert.ok(preview.includes('ledgerProfitSnapshot.totalIncome'));
  assert.ok(quickService.includes('FINANCIAL PERIOD AND RECONCILIATION RULES'));
  assert.ok(quickService.includes('not salesRevenue minus those values'));
  assert.ok(quickService.includes('Never mix a profit value from one basis with cost/expense figures from another'));
});

test('USD conversions require a live sourced RWF/USD rate', () => {
  assert.ok(preview.includes("https://open.er-api.com/v6/latest/RWF"));
  assert.ok(preview.includes('fxRate:liveRwfUsdRate'));
  assert.ok(quickService.includes('if no current fxRate is supplied, say a reliable live conversion is unavailable'));
});

test('spoken and display answers must be meaningfully distinct', () => {
  assert.ok(quickService.includes('The spoken section must be shorter than the display section'));
  assert.ok(quickService.includes('Do not repeat the spoken section verbatim as the entire display section'));
});

test('English speech converts currency amounts and counts into words before TTS',()=>{
 assert.ok(preview.includes('function sheriEnglishIntegerWords(value)'));
 assert.ok(preview.includes('function sheriEnglishCurrencyAmount(value,currency)'));
 assert.ok(preview.includes('function sheriNormalizeEnglishSpeechNumbers(text)'));
 assert.ok(preview.includes('sheriNormalizeEnglishSpeechNumbers(out)'));
 assert.ok(preview.includes('text=sheriPrepareSpeechText(text,requestedLang)'));
});
test('spoken normalization leaves visible financial figures unchanged',()=>{
 assert.ok(preview.includes('text=sheriPrepareSpeechText(text,queuedLang)'));
 assert.ok(preview.includes('sheriCommitAssistantHistory(thisTurnId,fullAnswer.trim())'));
 assert.ok(quickService.includes('keep exact digits in the display section'));
});
test('SheriCeri avoids canned AI identity disclaimers and robotic openings',()=>{
 assert.ok(quickService.includes('Do not volunteer robotic identity disclaimers'));
 assert.ok(quickService.includes('Never begin ordinary business answers by introducing yourself'));
 assert.ok(quickService.includes('vary sentence rhythms'));
 assert.ok(quickService.includes('never output digits in the spoken TTS channel'));
});

test('English speech normalization spells out RWF amounts, cents and transaction counts',()=>{
 const start=preview.indexOf('// Convert figures into natural spoken English for TTS only;');
 const end=preview.indexOf('function sheriPrepareSpeechText(text,lang){',start);
 assert.ok(start>=0&&end>start,'speech number helpers are present');
 const helpers=preview.slice(start,end);
 const api=runInNewContext(helpers+';({sheriNormalizeEnglishSpeechNumbers})');
 assert.equal(api.sheriNormalizeEnglishSpeechNumbers('RF 9,124,881.76 across 79 transactions'),'nine million one hundred twenty-four thousand eight hundred eighty-one Rwandan francs and seventy-six centimes across seventy-nine transactions');
 assert.equal(api.sheriNormalizeEnglishSpeechNumbers('RWF 2,611,136.9314'),'two million six hundred eleven thousand one hundred thirty-six Rwandan francs and ninety-three centimes');
 assert.equal(api.sheriNormalizeEnglishSpeechNumbers('RF 25,300'),'twenty-five thousand three hundred Rwandan francs');
 assert.equal(api.sheriNormalizeEnglishSpeechNumbers('USD 1,250.50'),'one thousand two hundred fifty US dollars and fifty cents');
});

test('English speech output contains no numeric digit strings after normalization',()=>{
 const start=preview.indexOf('// Convert figures into natural spoken English for TTS only;');
 const end=preview.indexOf('function sheriPrepareSpeechText(text,lang){',start);
 const api=runInNewContext(preview.slice(start,end)+';({sheriNormalizeEnglishSpeechNumbers})');
 const spoken=api.sheriNormalizeEnglishSpeechNumbers('Profit RF 2,611,136.9314; costs RF 6,114,844.8286; expenses RF 25,300.');
 assert.doesNotMatch(spoken,/\\d/);
 assert.match(spoken,/two million six hundred eleven thousand/);
 assert.match(spoken,/ninety-three centimes/);
});

test('SheriCeri navigation guidance is grounded in the live AIBOSX menu snapshot',()=>{
 assert.ok(preview.includes('function sheriGetAppNavigationContext()'));
 assert.ok(preview.includes('mainMenu:readButtons(mainNav)'));
 assert.ok(preview.includes('commandCenterMenu:readButtons(commandNav)'));
 assert.ok(preview.includes('screens,'));
 assert.ok(preview.includes('appNavigation:sheriGetAppNavigationContext()'));
 assert.ok(quickService.includes('APPLICATION NAVIGATION MUST BE GROUNDED'));
 assert.ok(quickService.includes('Never infer a generic top bar, profile icon, hamburger menu, Orders tab, Pending Orders page'));
});
test('SheriCeri voice endpoint cannot claim unverified purchase or other business actions',()=>{
 assert.ok(preview.includes('voiceEndpointCanCreatePurchase:false'));
 assert.ok(preview.includes('voiceEndpointCanApprovePurchase:false'));
 assert.ok(quickService.includes('ACTION EXECUTION MUST BE GROUNDED'));
 assert.ok(quickService.includes('this SheriCeri voice endpoint is read-only'));
 assert.ok(quickService.includes('A low-stock alert or suggested quantity is not an order'));
 assert.ok(quickService.includes('ERROR RECOVERY'));
});

test('SheriCeri grounding preserves the full app menu instead of truncating its first entries',()=>{
 assert.ok(quickService.includes('/(menu|screen|navigation)/i.test(key) ? value.slice(0, 20) : value.slice(-6)'));
});

test('Verified AIBOSX navigation remains in context even when web search mode is selected',()=>{
 assert.ok(quickService.includes('const verifiedAppContext = JSON.stringify(compactPromptContext({'));
 assert.ok(quickService.includes('Verified AIBOSX navigation and action capabilities (authoritative)'));
});
