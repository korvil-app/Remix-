export interface SokProgrammingLanguageEntry {
  id: string;
  name: string;
  aliases: string[];
  category: 'Web & UI' | 'Mobile' | 'Backend & API' | 'Sistemas & Baixo Nível' | 'IA & Dados' | 'Banco & Config';
  fileExt: string;
  paradigm: string;
  variablesSyntax: string;
  functionSyntax: string;
  controlSyntax: string;
  useCases: string;
  offlineTemplate: string;
}

export const PROGRAMMING_LANGUAGES_DICTIONARY: ReadonlyArray<SokProgrammingLanguageEntry> = [
  {
    id: 'typescript',
    name: 'TypeScript',
    aliases: ['ts', 'tsx', 'typescript'],
    category: 'Web & UI',
    fileExt: 'ts',
    paradigm: 'Tipado estático / Funcional / OOP',
    variablesSyntax: 'const nome: string = "S.O.K"; let ativo: boolean = true;',
    functionSyntax: 'export function executar(input: string): string { return input.trim(); }',
    controlSyntax: 'if (ok) { ... } for (const item of lista) { ... }',
    useCases: 'Apps React, servidores Node.js, SDKs, sistemas seguros e escaláveis',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (TypeScript)
export interface ResultadoTarefa {
  titulo: string;
  concluida: boolean;
  criadoEm: string;
}

export function criarTarefa(titulo: string): ResultadoTarefa {
  return { titulo: titulo.trim(), concluida: false, criadoEm: new Date().toISOString() };
}`,
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    aliases: ['js', 'jsx', 'ecmascript', 'node', 'javascript'],
    category: 'Web & UI',
    fileExt: 'js',
    paradigm: 'Dinâmico / Orientado a Eventos / Web',
    variablesSyntax: 'const versao = 1; let contador = 0;',
    functionSyntax: 'const somar = (a, b) => a + b;',
    controlSyntax: 'lista.map(x => x * 2).filter(Boolean);',
    useCases: 'Interatividade Web, automação DOM, APIs rápidas e scripts Node',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (JavaScript)
export function processarFluxo(dados = []) {
  return dados.map((item, idx) => ({ ordem: idx + 1, item, status: 'ok' }));
}`,
  },
  {
    id: 'python',
    name: 'Python',
    aliases: ['py', 'python', 'python3'],
    category: 'IA & Dados',
    fileExt: 'py',
    paradigm: 'Multi-paradigma / Legível / Automação & IA',
    variablesSyntax: 'nome = "KAI"; itens = [1, 2, 3]; mapa = {"ok": True}',
    functionSyntax: 'def executar(texto: str) -> dict:\n    return {"entrada": texto}',
    controlSyntax: 'for item in itens:\n    if item > 0:\n        print(item)',
    useCases: 'IA, scripts de automação, análise de dados, APIs FastAPI/Flask',
    offlineTemplate: `# Gerado pelo Dicionário Offline S.O.K (Python)
from datetime import datetime

def executar_rotina(comando: str) -> dict:
    return {
        "sistema": "S.O.K",
        "comando": comando.strip(),
        "executado_em": datetime.now().isoformat(),
    }`,
  },
  {
    id: 'html5',
    name: 'HTML5',
    aliases: ['html', 'html5', 'pagina', 'web'],
    category: 'Web & UI',
    fileExt: 'html',
    paradigm: 'Marcação estrutural da Web',
    variablesSyntax: '<section id="app" data-sok="ativo">...</section>',
    functionSyntax: '<button type="button" onclick="executar()">Executar</button>',
    controlSyntax: '<main><header>...</header><article>...</article></main>',
    useCases: 'Estrutura de sites, apps Web, formulários e visualização no chat',
    offlineTemplate: `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><title>Criado pelo S.O.K</title></head>
<body><main id="app"><h1>KAI APP Offline</h1></main></body>
</html>`,
  },
  {
    id: 'css3',
    name: 'CSS3',
    aliases: ['css', 'css3', 'estilo', 'visual'],
    category: 'Web & UI',
    fileExt: 'css',
    paradigm: 'Estilização declarativa / Grid & Flexbox',
    variablesSyntax: ':root { --cor-primaria: #2563eb; --raio: 12px; }',
    functionSyntax: '.cartao { display: grid; gap: 1rem; border-radius: var(--raio); }',
    controlSyntax: '@media (max-width: 768px) { .cartao { padding: 12px; } }',
    useCases: 'Layouts responsivos, temas claro/escuro, animações KORVIL',
    offlineTemplate: `:root { --sok-bg: #090d16; --sok-accent: #2563eb; }
.sok-card {
  background: #111827;
  color: #f8fafc;
  border: 1px solid rgba(37, 99, 235, 0.35);
  border-radius: 16px;
  padding: 16px;
}`,
  },
  {
    id: 'kotlin',
    name: 'Kotlin',
    aliases: ['kt', 'kotlin', 'android', 'compose'],
    category: 'Mobile',
    fileExt: 'kt',
    paradigm: 'OOP + Funcional / Null-Safe (Android)',
    variablesSyntax: 'val appName: String = "KAI APP"; var ativo = true',
    functionSyntax: 'fun responder(cmd: String): String = "S.O.K: $cmd"',
    controlSyntax: 'when (estado) { 1 -> "Ativo" else -> "Standby" }',
    useCases: 'Apps Android nativos, Jetpack Compose, Gradle e bridges mobile',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (Kotlin)
data class KaiAction(val name: String, val active: Boolean = true)

fun runAction(action: KaiAction): String {
    return if (action.active) "Executado: \${action.name}" else "Pausado"
}`,
  },
  {
    id: 'java',
    name: 'Java',
    aliases: ['java', 'jvm', 'spring'],
    category: 'Backend & API',
    fileExt: 'java',
    paradigm: 'Orientado a Objetos tipado',
    variablesSyntax: 'String sistema = "S.O.K"; int versao = 1;',
    functionSyntax: 'public String executar(String cmd) { return "OK: " + cmd; }',
    controlSyntax: 'for (String item : lista) { System.out.println(item); }',
    useCases: 'Sistemas corporativos, Android legado, backend Spring Boot',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (Java)
public class SokModule {
    public String executar(String comando) {
        return "S.O.K executou: " + comando.trim();
    }
}`,
  },
  {
    id: 'swift',
    name: 'Swift',
    aliases: ['swift', 'ios', 'swiftui'],
    category: 'Mobile',
    fileExt: 'swift',
    paradigm: 'Seguro / Orientado a Protocolos (Apple)',
    variablesSyntax: 'let nome = "KAI"; var ouvindo = true',
    functionSyntax: 'func ativar(comando: String) -> String { return "OK: \\(comando)" }',
    controlSyntax: 'if ouvindo { print("Standby") }',
    useCases: 'Aplicativos iOS, iPadOS e macOS com SwiftUI',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (Swift)
struct KaiCommand {
    let text: String
    func execute() -> String { "S.O.K processou: \\(text)" }
}`,
  },
  {
    id: 'dart',
    name: 'Dart / Flutter',
    aliases: ['dart', 'flutter'],
    category: 'Mobile',
    fileExt: 'dart',
    paradigm: 'OOP / Reativo multiplataforma',
    variablesSyntax: 'final String titulo = "KAI"; var contagem = 0;',
    functionSyntax: 'String executar(String entrada) => "Pronto: $entrada";',
    controlSyntax: 'items.map((e) => Text(e)).toList();',
    useCases: 'Apps Android, iOS e Web com código único Flutter',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (Dart)
class SokWorker {
  String run(String input) => 'KAI executou: \${input.trim()}';
}`,
  },
  {
    id: 'csharp',
    name: 'C# (.NET)',
    aliases: ['c#', 'csharp', 'cs', 'dotnet', 'unity'],
    category: 'Backend & API',
    fileExt: 'cs',
    paradigm: 'Tipado estático / OOP / LINQ',
    variablesSyntax: 'string nome = "S.O.K"; var ativo = true;',
    functionSyntax: 'public string Executar(string cmd) => $"OK: {cmd}";',
    controlSyntax: 'foreach (var x in lista) { Console.WriteLine(x); }',
    useCases: 'APIs .NET, sistemas Windows, jogos em Unity 3D',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (C#)
public record KaiTask(string Title, bool Done = false);`,
  },
  {
    id: 'cpp',
    name: 'C++',
    aliases: ['c++', 'cpp', 'arduino', 'esp32'],
    category: 'Sistemas & Baixo Nível',
    fileExt: 'cpp',
    paradigm: 'Compilado / Alta performance / Hardware',
    variablesSyntax: 'int pinoRele = 5; bool ligado = false;',
    functionSyntax: 'void alternarRele(int pino) { digitalWrite(pino, HIGH); }',
    controlSyntax: 'for (int i = 0; i < 3; i++) { ... }',
    useCases: 'ESP32, Arduino, automação residencial (tomadas/relés), motores 3D',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (C++ / ESP32)
#include <string>
std::string processarComandoHardware(const std::string& cmd) {
    return "Hardware OK: " + cmd;
}`,
  },
  {
    id: 'c',
    name: 'C',
    aliases: ['linguagem c', 'clang', 'c99'],
    category: 'Sistemas & Baixo Nível',
    fileExt: 'c',
    paradigm: 'Procedural / Baixo nível',
    variablesSyntax: 'int codigo = 200; char status[] = "OK";',
    functionSyntax: 'int somar(int a, int b) { return a + b; }',
    controlSyntax: 'if (codigo == 200) { printf("%s\\n", status); }',
    useCases: 'Firmware, sistemas embarcados, drivers e kernels',
    offlineTemplate: `/* Gerado pelo Dicionário Offline S.O.K (C) */
#include <stdio.h>
int main(void) {
    printf("S.O.K Nucleo C ativo\\n");
    return 0;
}`,
  },
  {
    id: 'go',
    name: 'Go (Golang)',
    aliases: ['go', 'golang'],
    category: 'Backend & API',
    fileExt: 'go',
    paradigm: 'Concorrente / Simples / Compilado',
    variablesSyntax: 'nome := "S.O.K"; var porta int = 3000',
    functionSyntax: 'func Executar(cmd string) string { return "OK: " + cmd }',
    controlSyntax: 'go func() { canal <- true }()',
    useCases: 'Microserviços, daemons em segundo plano, CLI e rede rápida',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (Go)
package main
func Processar(cmd string) string { return "S.O.K Go: " + cmd }`,
  },
  {
    id: 'rust',
    name: 'Rust',
    aliases: ['rust', 'rs', 'wasm'],
    category: 'Sistemas & Baixo Nível',
    fileExt: 'rs',
    paradigm: 'Seguro em memória / Sem GC / WebAssembly',
    variablesSyntax: 'let nome = "S.O.K"; let mut contador: u32 = 0;',
    functionSyntax: 'pub fn executar(cmd: &str) -> String { format!("OK: {}", cmd) }',
    controlSyntax: 'match estado { Ok(v) => v, Err(_) => String::new() }',
    useCases: 'Ferramentas ultra-rápidas, WebAssembly, sistemas seguros',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (Rust)
pub fn processar_sok(entrada: &str) -> String {
    format!("S.O.K Rust executou: {}", entrada.trim())
}`,
  },
  {
    id: 'php',
    name: 'PHP',
    aliases: ['php', 'laravel'],
    category: 'Backend & API',
    fileExt: 'php',
    paradigm: 'Server-side Web',
    variablesSyntax: '$nome = "S.O.K"; $itens = [];',
    functionSyntax: 'function responder(string $msg): array { return ["ok" => true, "msg" => $msg]; }',
    controlSyntax: 'foreach ($itens as $item) { echo $item; }',
    useCases: 'Sites dinâmicos, APIs Laravel/WordPress, integrações rápidas',
    offlineTemplate: `<?php
// Gerado pelo Dicionário Offline S.O.K (PHP)
function executar_sok(string $cmd): array {
    return ['status' => 'ok', 'comando' => trim($cmd)];
}`,
  },
  {
    id: 'ruby',
    name: 'Ruby',
    aliases: ['ruby', 'rb', 'rails'],
    category: 'Backend & API',
    fileExt: 'rb',
    paradigm: 'Expressivo / OOP puro',
    variablesSyntax: 'nome = "S.O.K"; ativo = true',
    functionSyntax: 'def executar(cmd); "S.O.K: #{cmd}"; end',
    controlSyntax: 'lista.each { |item| puts item }',
    useCases: 'Automação elegante e aplicações Web Rails',
    offlineTemplate: `# Gerado pelo Dicionário Offline S.O.K (Ruby)
def rodar_sok(comando)
  { ok: true, comando: comando.strip }
end`,
  },
  {
    id: 'sql',
    name: 'SQL (PostgreSQL / SQLite / MySQL)',
    aliases: ['sql', 'postgres', 'postgresql', 'sqlite', 'mysql'],
    category: 'Banco & Config',
    fileExt: 'sql',
    paradigm: 'Consulta Relacional Declarativa',
    variablesSyntax: 'CREATE TABLE registros (id TEXT PRIMARY KEY, titulo TEXT NOT NULL);',
    functionSyntax: 'SELECT id, titulo FROM registros WHERE ativo = TRUE ORDER BY id DESC;',
    controlSyntax: 'INSERT INTO registros (id, titulo) VALUES ($1, $2);',
    useCases: 'Banco de dados estruturado, relatórios, consultas K-B.D',
    offlineTemplate: `-- Gerado pelo Dicionário Offline S.O.K (SQL)
CREATE TABLE IF NOT EXISTS sok_registros (
  id TEXT PRIMARY KEY,
  setor TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  criado_em BIGINT NOT NULL
);`,
  },
  {
    id: 'bash',
    name: 'Bash / Shell Script',
    aliases: ['bash', 'sh', 'shell', 'zsh', 'terminal', 'linux'],
    category: 'Backend & API',
    fileExt: 'sh',
    paradigm: 'Automação CLI Linux / Android Termux',
    variablesSyntax: 'NOME="S.O.K"; ARQUIVO="./saida.txt"',
    functionSyntax: 'executar() { echo "S.O.K: $1"; }',
    controlSyntax: 'if [ -f "$ARQUIVO" ]; then echo "Existe"; fi',
    useCases: 'Build automático, deploy GitHub Pages, scripts Node e Termux',
    offlineTemplate: `#!/usr/bin/env bash
# Gerado pelo Dicionário Offline S.O.K (Bash)
set -euo pipefail
echo "S.O.K automacao executada em $(date)"`,
  },
  {
    id: 'powershell',
    name: 'PowerShell',
    aliases: ['ps1', 'powershell', 'windows'],
    category: 'Backend & API',
    fileExt: 'ps1',
    paradigm: 'Automação Windows / Objetos CLI',
    variablesSyntax: '$Sistema = "S.O.K"; $Ativo = $true',
    functionSyntax: 'function Invoke-Sok { param($Cmd) "OK: $Cmd" }',
    controlSyntax: 'foreach ($i in $Itens) { Write-Output $i }',
    useCases: 'Automação no Windows, tarefas locais e scripts',
    offlineTemplate: `# Gerado pelo Dicionário Offline S.O.K (PowerShell)
param([string]$Comando = "status")
Write-Output "S.O.K PowerShell: $Comando"`,
  },
  {
    id: 'lua',
    name: 'Lua',
    aliases: ['lua', 'roblox', 'luau'],
    category: 'Mobile',
    fileExt: 'lua',
    paradigm: 'Leve / Embarcável / Jogos',
    variablesSyntax: 'local nome = "S.O.K"; local ativo = true',
    functionSyntax: 'local function executar(cmd) return "OK: " .. cmd end',
    controlSyntax: 'for i = 1, 10 do print(i) end',
    useCases: 'Jogos (Roblox/LÖVE), scripts leves em hardware',
    offlineTemplate: `-- Gerado pelo Dicionário Offline S.O.K (Lua)
local function executar_sok(cmd)
  return { status = "ok", comando = cmd }
end
return executar_sok`,
  },
  {
    id: 'r',
    name: 'R',
    aliases: ['linguagem r', 'rstudio'],
    category: 'IA & Dados',
    fileExt: 'R',
    paradigm: 'Estatística & Gráficos',
    variablesSyntax: 'valores <- c(10, 20, 30); media <- mean(valores)',
    functionSyntax: 'resumir <- function(x) { list(media = mean(x), total = sum(x)) }',
    controlSyntax: 'ifelse(valores > 15, "Alto", "Normal")',
    useCases: 'Estatística, métricas e ciência de dados',
    offlineTemplate: `# Gerado pelo Dicionário Offline S.O.K (R)
analisar_dados <- function(vetor) {
  list(media = mean(vetor), maximo = max(vetor))
}`,
  },
  {
    id: 'scala',
    name: 'Scala',
    aliases: ['scala', 'spark'],
    category: 'IA & Dados',
    fileExt: 'scala',
    paradigm: 'Funcional + OOP na JVM',
    variablesSyntax: 'val sistema = "S.O.K"; var nivel = 1',
    functionSyntax: 'def executar(cmd: String): String = s"S.O.K: $cmd"',
    controlSyntax: 'lista.map(_.toUpperCase)',
    useCases: 'Big Data (Spark) e sistemas distribuídos',
    offlineTemplate: `// Gerado pelo Dicionário Offline S.O.K (Scala)
object SokRunner {
  def run(cmd: String): String = s"S.O.K Scala: \${cmd.trim}"
}`,
  },
  {
    id: 'elixir',
    name: 'Elixir',
    aliases: ['elixir', 'ex', 'phoenix'],
    category: 'Backend & API',
    fileExt: 'ex',
    paradigm: 'Funcional / Tolerante a Falhas',
    variablesSyntax: 'nome = "S.O.K"; ativo = true',
    functionSyntax: 'def executar(cmd), do: "S.O.K: #{cmd}"',
    controlSyntax: 'lista |> Enum.map(&String.trim/1)',
    useCases: 'Chats em tempo real e sistemas distribuídos contínuos',
    offlineTemplate: `# Gerado pelo Dicionário Offline S.O.K (Elixir)
defmodule SokCore do
  def executar(cmd), do: {:ok, String.trim(cmd)}
end`,
  },
  {
    id: 'solidity',
    name: 'Solidity',
    aliases: ['sol', 'solidity', 'web3', 'contrato'],
    category: 'Banco & Config',
    fileExt: 'sol',
    paradigm: 'Contratos Inteligentes EVM',
    variablesSyntax: 'address public owner; uint256 public versao = 1;',
    functionSyntax: 'function registrar(string memory nota) public { ... }',
    controlSyntax: 'require(msg.sender == owner, "Somente criador");',
    useCases: 'Contratos inteligentes e registros imutáveis Web3',
    offlineTemplate: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
contract SokRegistry {
    string public ultimoRegistro;
    function salvar(string calldata valor) external { ultimoRegistro = valor; }
}`,
  },
  {
    id: 'graphql',
    name: 'GraphQL',
    aliases: ['graphql', 'gql'],
    category: 'Banco & Config',
    fileExt: 'graphql',
    paradigm: 'Tipagem de APIs e Consultas',
    variablesSyntax: 'type ProdutoFinal { id: ID! nome: String! ativo: Boolean! }',
    functionSyntax: 'type Query { produtosFinais: [ProdutoFinal!]! }',
    controlSyntax: 'query { produtosFinais { id nome } }',
    useCases: 'Consultas exatas de API sem excesso de dados',
    offlineTemplate: `# Gerado pelo Dicionário Offline S.O.K (GraphQL)
type SokModulo { id: ID! nome: String! versao: Int! }
type Query { listarModulos: [SokModulo!]! }`,
  },
  {
    id: 'json_yaml',
    name: 'JSON / YAML',
    aliases: ['json', 'yaml', 'yml', 'config'],
    category: 'Banco & Config',
    fileExt: 'json',
    paradigm: 'Estruturação de Dados e Configurações',
    variablesSyntax: '{ "sistema": "S.O.K", "versao": 1, "standby": true }',
    functionSyntax: 'sistema: S.O.K\nstandby: true\nmodulos:\n  - voz\n  - dicionario',
    controlSyntax: 'JSON.stringify(obj, null, 2)',
    useCases: 'Manifestos PWA, esquemas K-B.D, automações CI/CD GitHub',
    offlineTemplate: `{
  "sistema": "S.O.K",
  "nucleo": ["Voz", "DicionarioOffline", "EvolucaoUnificada"],
  "standbySempreAtivo": true
}`,
  },
  {
    id: 'haskell',
    name: 'Haskell',
    aliases: ['haskell', 'hs'],
    category: 'IA & Dados',
    fileExt: 'hs',
    paradigm: 'Funcional Puro',
    variablesSyntax: 'nome :: String; nome = "S.O.K"',
    functionSyntax: 'executar :: String -> String; executar s = "OK: " ++ s',
    controlSyntax: 'map (++ "!") ["K-AI", "K-B.D", "K-O.R"]',
    useCases: 'Validação lógica matemática e compiladores',
    offlineTemplate: `-- Gerado pelo Dicionário Offline S.O.K (Haskell)
executarSok :: String -> String
executarSok cmd = "S.O.K Haskell: " ++ cmd`,
  },
  {
    id: 'assembly',
    name: 'Assembly (x86 / ARM)',
    aliases: ['asm', 'assembly', 'x86', 'arm'],
    category: 'Sistemas & Baixo Nível',
    fileExt: 'asm',
    paradigm: 'Instruções diretas de CPU',
    variablesSyntax: 'MOV R0, #1  ; Carrega 1 no registrador R0',
    functionSyntax: 'ADD R0, R0, R1  ; Soma registradores',
    controlSyntax: 'CMP R0, #0 ; BEQ fim',
    useCases: 'Bootloaders, otimização extrema de hardware e microcontroladores',
    offlineTemplate: `; Gerado pelo Dicionário Offline S.O.K (Assembly conceitual)
section .text
global _sok_ping
_sok_ping:
    mov eax, 1
    ret`,
  },
];

export function queryProgrammingDictionary(
  query: string
): SokProgrammingLanguageEntry[] {
  const q = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!q) return [...PROGRAMMING_LANGUAGES_DICTIONARY];

  const exact = PROGRAMMING_LANGUAGES_DICTIONARY.filter(
    (entry) =>
      entry.id === q ||
      entry.name.toLowerCase().includes(q) ||
      entry.aliases.some((a) => q.includes(a) || a.includes(q)) ||
      entry.category.toLowerCase().includes(q) ||
      entry.useCases.toLowerCase().includes(q)
  );
  return exact.length > 0 ? exact : [PROGRAMMING_LANGUAGES_DICTIONARY[0], PROGRAMMING_LANGUAGES_DICTIONARY[2]];
}

export function synthesizeCodeFromDictionary(
  requestText: string,
  preferredLangId?: string
): {
  language: SokProgrammingLanguageEntry;
  code: string;
  explanation: string;
} {
  const matches = preferredLangId
    ? PROGRAMMING_LANGUAGES_DICTIONARY.filter((l) => l.id === preferredLangId)
    : queryProgrammingDictionary(requestText);
  const lang = matches[0] || PROGRAMMING_LANGUAGES_DICTIONARY[0];
  const cleanReq = requestText.trim() || 'Módulo criado offline dentro do KAI';
  const code = `${lang.offlineTemplate}

// Pedido processado offline pelo Dicionário S.O.K (${lang.name}):
// "${cleanReq.slice(0, 160)}"`;

  return {
    language: lang,
    code,
    explanation: `Gerado diretamente dentro do K-AI lendo o Dicionário Offline em ${lang.name} (${lang.paradigm}), sem depender de internet nem colar código externo.`,
  };
}
