import * as monaco from 'monaco-editor/editor';
import 'monaco-editor/languages/definitions/cpp/register';
import 'monaco-editor/languages/definitions/shell/register';
import 'monaco-editor/languages/definitions/python/register';
import 'monaco-editor/languages/definitions/markdown/register';
import 'monaco-editor/language/json/monaco.contribution';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';

(globalThis as any).MonacoEnvironment={getWorker:(_:string,label:string)=>label==='json'?new JsonWorker():new EditorWorker()};
export {monaco};
