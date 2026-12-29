import texts from './ui-copy.json';
export function copy(key:string,fallback:string){return (texts as Record<string,string>)[key]||fallback;}
