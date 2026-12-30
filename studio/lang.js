// 一个项目的剧本语言：能写哪些动作、人都叫什么。角色和应用没变就用同一份。
import { createContext, useContext } from 'react'
import { grammar } from '../src/actions.js'

const made = new WeakMap()
export function lang(project) {
  const kept = made.get(project.characters) ?? made.set(project.characters, {}).get(project.characters), key = project.system + (project.apps ?? '')
  return kept[key] ??= grammar({ system: project.system, apps: project.apps, people: project.characters })
}
export const Lang = createContext(null)
export const useLang = () => useContext(Lang)
