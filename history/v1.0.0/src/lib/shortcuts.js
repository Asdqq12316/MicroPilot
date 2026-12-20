// Keyboard shortcut reference shared by the help modal and the command palette.
export const SHORTCUT_GROUPS = [
  {
    title: '运行与设备',
    items: [
      ['F5', '在设备上运行当前脚本'],
      ['Ctrl + F5', '在设备上运行并保存为 /main.py'],
      ['Shift + F5', '在电脑上用 CPython 运行'],
      ['Ctrl + F2', '停止运行 / 中断设备程序'],
      ['Ctrl + `', '显示或隐藏底部面板'],
      ['Ctrl + Shift + R', '设备软复位'],
    ],
  },
  {
    title: '文件与项目',
    items: [
      ['Ctrl + N', '新建文件'],
      ['Ctrl + O', '打开文件'],
      ['Ctrl + Alt + O', '打开项目文件夹'],
      ['Ctrl + S', '保存'],
      ['Ctrl + Shift + S', '另存为'],
      ['Ctrl + Alt + S', '保存全部'],
      ['Ctrl + W', '关闭当前标签'],
      ['Ctrl + Shift + T', '重新打开已关闭的标签'],
      ['Ctrl + P', '快速打开项目文件'],
    ],
  },
  {
    title: '编辑与导航',
    items: [
      ['Ctrl + Space', '触发代码补全'],
      ['Ctrl + /', '切换行注释'],
      ['Ctrl + F', '查找'],
      ['Ctrl + H', '替换'],
      ['Ctrl + G', '跳转到行'],
      ['Ctrl + Shift + O', '转到符号（大纲）'],
      ['Ctrl + Shift + P / F1', '命令面板'],
      ['Ctrl + + / - / 0', '放大 / 缩小 / 重置界面缩放'],
    ],
  },
  {
    title: '视图',
    items: [
      ['Ctrl + B', '显示或隐藏侧栏'],
      ['Ctrl + ,', '打开设置'],
      ['F2', '重命名当前文件（资源管理器）'],
      ['Esc', '关闭弹窗 / 面板'],
    ],
  },
];
