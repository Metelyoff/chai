import './app/styles/fonts.css'
import './app/styles/base.css'
import './app/styles/stage.css'
import './app/styles/menu.css'
import { startApp } from './engine/shell.js'

const root = document.getElementById('app')
if (root) startApp(root)
