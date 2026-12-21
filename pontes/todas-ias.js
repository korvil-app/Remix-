// Ponte KORVIL: conteúdo fica na dona; aqui só a conexão para acompanhar.
window.KORVIL_PONTES="+json.dumps(registry,ensure_ascii=False)+";
window.korvilPonte=function(nome){var i=window.KORVIL_PONTES.ias.find(function(x){return x.nome===nome});return i?i.url:null};
