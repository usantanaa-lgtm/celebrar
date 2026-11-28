/**
 * Buscador de cifras do Celebrar
 * Cole este código em script.google.com → Novo projeto, depois
 * Implantar → Nova implantação → App da Web
 *   Executar como: Eu  ·  Quem pode acessar: Qualquer pessoa
 * Copie o endereço que termina em /exec e cole em Celebrar → Ajustes → Buscador de cifras.
 * Só aceita links do cifraclub.com.br. Não acessa seus arquivos nem seu Drive.
 */
var VERSAO_BUSCADOR = 1;

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try { out = buscar_(String(p.url || '')); }
  catch (err) { out = { ok: false, erro: 'Falha ao buscar: ' + err }; }
  out.v = VERSAO_BUSCADOR;
  var json = JSON.stringify(out);
  if (p.callback && /^[\w.$]+$/.test(p.callback)) {
    return ContentService.createTextOutput(p.callback + '(' + json + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function buscar_(url) {
  url = url.trim();
  if (!url) return { ok: true, pronto: true };
  var m = url.match(/^https?:\/\/(?:www\.|m\.)?cifraclub\.com\.br(\/[a-z0-9\-]+\/[a-z0-9\-]+\/(?:[a-z0-9\-]+\.html)?)/i);
  if (!m) return { ok: false, erro: 'Só links do cifraclub.com.br' };
  var limpo = 'https://www.cifraclub.com.br' + m[1];
  var r = UrlFetchApp.fetch(limpo, {
    muteHttpExceptions: true, followRedirects: true,
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' }
  });
  var code = r.getResponseCode();
  if (code !== 200) return { ok: false, erro: 'O Cifra Club respondeu com o código ' + code };
  var res = extrair_(r.getContentText('UTF-8'));
  res.url = limpo;
  return res;
}

function extrair_(html) {
  var pres = [], re = /<pre[^>]*>([\s\S]*?)<\/pre>/gi, x;
  while ((x = re.exec(html))) pres.push(x[1]);
  if (!pres.length) return { ok: false, erro: 'Não encontrei a cifra na página (o Cifra Club pode ter mudado o formato)' };
  pres.sort(function (a, b) { return b.length - a.length; });
  var text = texto_(pres[0]).replace(/\r/g, '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');
  var title = pega_(html, /<h1[^>]*class="[^"]*t1[^"]*"[^>]*>([\s\S]*?)<\/h1>/i);
  var artist = pega_(html, /<h2[^>]*class="[^"]*t3[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
  if (!title || !artist) {
    var t = pega_(html, /<title>([\s\S]*?)<\/title>/i).replace(/^cifra( de)?\s+/i, '');
    var parts = t.split(/\s+-\s+/);
    if (!title && parts[0]) title = parts[0];
    if (!artist && parts[1] && !/cifra club/i.test(parts[1])) artist = parts[1];
  }
  var key = '';
  var k = html.match(/cifra_tom[\s\S]{0,400}?<a[^>]*>\s*([A-G][#b]?m?)\s*</i) || html.match(/[Tt]om:\s*(?:<[^>]+>\s*)*([A-G][#b]?m?)\b/);
  if (k) key = k[1];
  var capo = '';
  var c = html.match(/cifra_capo[\s\S]{0,400}?(\d+)\s*[ªº]?\s*casa/i) || html.match(/[Cc]apotraste[^<]{0,40}?(\d+)/);
  if (c) capo = c[1];
  return { ok: true, title: title, artist: artist, key: key, capo: capo, text: text };
}

function pega_(html, re) { var m = html.match(re); return m ? texto_(m[1]).replace(/\s+/g, ' ').trim() : ''; }

function texto_(h) {
  return h.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); })
    .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); })
    .replace(/&([A-Za-z])(acute|grave|circ|tilde|uml|cedil);/g, function (_, l, k) {
      var d = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' }[k];
      return (l + d).normalize('NFC');
    })
    .replace(/&ordf;/g, 'ª').replace(/&ordm;/g, 'º').replace(/&hellip;/g, '…').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—')
    .replace(/&amp;/g, '&');
}
