import { shell } from 'electron'
import { stat } from 'node:fs/promises'

/** 在系统资源管理器中显示文件并选中它；文件不存在时返回 false。 */
export async function revealFileInFolder(filePath: string): Promise<boolean> {
  try {
    const info = await stat(filePath)
    if (!info.isFile()) return false
  } catch {
    return false
  }
  shell.showItemInFolder(filePath)
  return true
}

/** 用系统默认文件管理器打开目录；目录不存在或打开失败时返回 false。 */
export async function openFolderInExplorer(folderPath: string): Promise<boolean> {
  try {
    const info = await stat(folderPath)
    if (!info.isDirectory()) return false
  } catch {
    return false
  }
  const error = await shell.openPath(folderPath)
  return error === ''
}
