export interface Preferences {theme:'dark'|'light';layout:'horizontal'|'vertical';fontSize:number}
const key='lab-ui-preferences-v1';
export function readPreferences():Preferences{
 const defaults:Preferences={theme:'dark',layout:'horizontal',fontSize:14};
 try{const p=JSON.parse(localStorage.getItem(key)||'{}');return {theme:p.theme==='light'?'light':'dark',layout:p.layout==='vertical'?'vertical':'horizontal',fontSize:[12,14,16,18].includes(p.fontSize)?p.fontSize:14}}catch{return defaults}
}
export function writePreferences(p:Preferences){localStorage.setItem(key,JSON.stringify(p))}
