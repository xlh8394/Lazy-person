// Quantumult X 991 资源解析器参数面板测试脚本
// 用法：把本文件托管到 https 地址，设为 [general] resource_parser_url 或单个重写资源的解析器
var $parser = $parser || {};
$parser.hashSchema = function () {
  var resource = (typeof $resource === "undefined" || !$resource) ? {} : $resource;
  var content = typeof resource.content === "string" ? resource.content : "";
  var sections = [], items = [];
  if (String(resource.type || "").toLowerCase() === "rewrite") {
    content.split(/\r?\n/).forEach(function (line) {
      var d = /^#!arg\s+(switch|text|select)\s+([A-Za-z0-9_-]+)\s*=\s*(.*)$/.exec(line.trim());
      if (!d) return;
      var rest = d[3].trim();
      if (d[1] === "switch") items.push({type:"switch",key:"arg."+d[2],label:d[2],description:"资源自己的开关参数",onValue:"true",offValue:"false",value:rest!=="false"});
      else if (d[1] === "select") {
        var opts = rest.split("|").map(function(o){return o.trim();}).filter(Boolean);
        if (opts.length>=2) items.push({type:"select",key:"arg."+d[2],label:d[2],description:"资源自己的选择参数",value:opts[0],options:opts.map(function(o){return{label:o,value:o};})});
      } else items.push({type:"text",key:"arg."+d[2],label:d[2],description:"资源自己的文本参数",value:rest,placeholder:rest});
    });
  }
  if (items.length) sections.push({type:"group",title:"资源参数",items:items});
  sections.push({type:"group",title:"解析器参数",items:[
    {type:"switch",key:"debug",label:"调试通知",description:"解析完成后弹通知显示参数值",onValue:"1",offValue:"0",value:false}
  ]});
  return {version:2,sections:sections};
};
$parser.hashToUI = function (hash) {
  var resource = (typeof $resource === "undefined" || !$resource) ? {} : $resource;
  var content = (String(resource.type||"").toLowerCase()==="rewrite" && typeof resource.content==="string") ? resource.content : "";
  var schema = $parser.hashSchema(), known = {}, given = {}, unknown = [];
  schema.sections.forEach(function(g){g.items.forEach(function(it){known[it.key]=it;});});
  (hash||"").split("&").forEach(function(pair){
    if(!pair) return;
    var i=pair.indexOf("="), k=i===-1?pair:pair.substring(0,i);
    if(known[k] && !(k in given)){ try{given[k]=decodeURIComponent(i===-1?"":pair.substring(i+1));}catch(e){unknown.push(pair);} }
    else unknown.push(pair);
  });
  var sections=[], info=[];
  [["name","名称"],["desc","说明"],["author","作者"]].forEach(function(f){
    var m=new RegExp("^#!"+f[0]+"\\s*=\\s*(.+)$","m").exec(content);
    if(m) info.push({type:"info",label:f[1],value:m[1].trim()});
  });
  if(info.length) sections.push({type:"group",title:"关于",items:info});
  schema.sections.forEach(function(g){
    var items=g.items.map(function(it){
      var shown=JSON.parse(JSON.stringify(it));
      if(it.key in given){
        if(it.type==="switch") shown.value = given[it.key]===it.onValue;
        else if(it.type==="select") shown.value = it.options.some(function(o){return o.value===given[it.key];}) ? given[it.key] : it.value;
        else shown.value = given[it.key];
      }
      return shown;
    });
    sections.push({type:"group",title:g.title,items:items});
  });
  return {version:2,sections:sections,unknown:unknown.join("&")};
};
$parser.uiToHash = function (values) {
  var schema=$parser.hashSchema(), known={}, parts=[];
  schema.sections.forEach(function(g){g.items.forEach(function(it){known[it.key]=it;});});
  Object.keys(values).forEach(function(k){
    var it=known[k]; if(k==="__unknown"||!it) return;
    var v=values[k];
    if(it.type==="switch"){ if(Boolean(v)!==it.value) parts.push(k+"="+(v?it.onValue:it.offValue)); }
    else if(String(v)!==it.value) parts.push(k+"="+encodeURIComponent(String(v)));
  });
  if(typeof values.__unknown==="string" && values.__unknown) parts.push(values.__unknown);
  return parts.join("&");
};
// 主流程
(function(){
  var type=String($resource.type||"").toLowerCase();
  if(type!=="rewrite"){ $done({content:$resource.content||""}); return; }
  var given={}, idx=String($resource.link||"").indexOf("#");
  if(idx!==-1) $resource.link.substring(idx+1).split("&").forEach(function(p){
    var i=p.indexOf("="); if(i>0){ try{given[p.substring(0,i)]=decodeURIComponent(p.substring(i+1));}catch(e){} }
  });
  var parsed=String($resource.content||""), broken=null;
  $parser.hashSchema().sections.forEach(function(g){ g.items.forEach(function(it){
    if(it.key.indexOf("arg.")!==0) return;
    var text;
    if(it.type==="switch") text=((it.key in given)?given[it.key]===it.onValue:it.value)?"":"#";
    else if(it.type==="select") text=it.options.some(function(o){return o.value===given[it.key];})?given[it.key]:it.value;
    else text=(it.key in given)?given[it.key]:it.value;
    if(/[\r\n]/.test(text)){broken=it.label;return;}
    parsed=parsed.split("{{{"+it.key.substring(4)+"}}}" ).join(text);
  });});
  var left=/\{\{\{[^}]*\}\}\}/.exec(parsed);
  if(broken) $done({error:"参数 "+broken+" 必须是单行"});
  else if(left) $done({error:"参数 "+left[0]+" 未声明"});
  else {
    if(given.debug==="1" && typeof $notify==="function") $notify("解析器测试","参数已应用",JSON.stringify(given));
    $done({content:parsed});
  }
})();
