import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowDown01Icon, ArrowDown02Icon, ArrowExpand01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowTurnBackwardIcon, ArrowTurnForwardIcon, ArrowUp02Icon,
  Cancel01Icon, ChatBotIcon, CheckmarkCircle02Icon, CommandLineIcon, ComputerIcon, Copy01Icon, CopyPlusIcon, Cursor01Icon, Delete02Icon, Download04Icon,
  DragDropVerticalIcon, Folder01Icon, HelpCircleIcon, HistoryIcon, Key01Icon, MagicWand01Icon, Moon02Icon, MoreHorizontalIcon, MusicNote01Icon,
  Note01Icon, PencilEdit02Icon, PlayIcon, PlusSignIcon, Refresh01Icon, ScissorIcon, Search01Icon, Settings01Icon, StopIcon, Sun03Icon, Tag01Icon,
  Target01Icon, Tick02Icon, UserCircleIcon, VolumeHighIcon, VolumeOffIcon,
} from '@hugeicons/core-free-icons'

/*
 * The project's icon set: Hugeicons (free, stroke) behind the component names the code already uses.
 * Pick new icons from https://hugeicons.com/ and add them here; components never import an icon package
 * directly. `weight="bold"` thickens the stroke; `weight="fill"` also fills the shape in the stroke's
 * colour, which only reads right on closed outlines.
 */
// The stroke is in screen pixels at every size (absoluteStrokeWidth): 1.5px, 2px for bold. Without it the
// stroke scales with the 24-unit artboard, so a 20px icon drew 1.25px and a 14px one 0.875px, and icons of
// different sizes side by side looked heavy, thin or blurred (2026-11-09).
function icon(svg, name) {
  const Icon = ({ size = 20, weight, strokeWidth, ...props }) => <HugeiconsIcon icon={svg} size={size} absoluteStrokeWidth strokeWidth={strokeWidth ?? (weight === 'bold' || weight === 'fill' ? 2 : 1.5)} {...(weight === 'fill' ? { fill: 'currentColor' } : {})} {...props} />
  Icon.displayName = name
  return Icon
}

export const ArrowDown = icon(ArrowDown02Icon, 'ArrowDown')
export const ArrowUp = icon(ArrowUp02Icon, 'ArrowUp')
export const CaretDown = icon(ArrowDown01Icon, 'CaretDown')
export const CaretLeft = icon(ArrowLeft01Icon, 'CaretLeft')
export const CaretRight = icon(ArrowRight01Icon, 'CaretRight')
export const Check = icon(Tick02Icon, 'Check')
export const CheckCircle = icon(CheckmarkCircle02Icon, 'CheckCircle')
export const Copy = icon(Copy01Icon, 'Copy')
export const CopyPlus = icon(CopyPlusIcon, 'CopyPlus')
export const Expand = icon(ArrowExpand01Icon, 'Expand')
export const HelpCircle = icon(HelpCircleIcon, 'HelpCircle')
export const Note = icon(Note01Icon, 'Note')
export const Crosshair = icon(Target01Icon, 'Crosshair')
export const Cursor = icon(Cursor01Icon, 'Cursor')
export const Desktop = icon(ComputerIcon, 'Desktop')
export const DotsSixVertical = icon(DragDropVerticalIcon, 'DotsSixVertical')
export const DotsThree = icon(MoreHorizontalIcon, 'DotsThree')
export const DownloadSimple = icon(Download04Icon, 'DownloadSimple')
export const FolderSimple = icon(Folder01Icon, 'FolderSimple')
export const Undo = icon(ArrowTurnBackwardIcon, 'Undo')
export const Redo = icon(ArrowTurnForwardIcon, 'Redo')
export const MagicWand = icon(MagicWand01Icon, 'MagicWand')
export const MagnifyingGlass = icon(Search01Icon, 'MagnifyingGlass')
export const Moon = icon(Moon02Icon, 'Moon')
export const PencilSimple = icon(PencilEdit02Icon, 'PencilSimple')
export const Plus = icon(PlusSignIcon, 'Plus')
export const Tag = icon(Tag01Icon, 'Tag')
export const Sun = icon(Sun03Icon, 'Sun')
export const Trash = icon(Delete02Icon, 'Trash')
export const ArrowClockwise = icon(Refresh01Icon, 'ArrowClockwise')
export const UserCircle = icon(UserCircleIcon, 'UserCircle')
export const CommandLine = icon(CommandLineIcon, 'CommandLine')
export const MusicNote = icon(MusicNote01Icon, 'MusicNote')
export const SpeakerHigh = icon(VolumeHighIcon, 'SpeakerHigh')
export const SpeakerSlash = icon(VolumeOffIcon, 'SpeakerSlash')
export const X = icon(Cancel01Icon, 'X')
export const Scissors = icon(ScissorIcon, 'Scissors')
export const Agent = icon(ChatBotIcon, 'Agent')
export const History = icon(HistoryIcon, 'History')
export const Play = icon(PlayIcon, 'Play')
export const Stop = icon(StopIcon, 'Stop')
export const Gear = icon(Settings01Icon, 'Gear')
export const Key = icon(Key01Icon, 'Key')

// Pause is drawn here, solid (2026-12-13): Hugeicons' stroke pause is two hollow 6-unit bars, which read as two
// fat outlines beside every play button. Two slim filled bars instead, no stroke, at any size and weight.
const PAUSE_BARS = [
  ['rect', { x: 6.25, y: 5, width: 3.5, height: 14, rx: 1.5, fill: 'currentColor', key: '0' }],
  ['rect', { x: 14.25, y: 5, width: 3.5, height: 14, rx: 1.5, fill: 'currentColor', key: '1' }],
]
export const Pause = ({ size = 20, weight, strokeWidth, ...props }) => <HugeiconsIcon icon={PAUSE_BARS} size={size} absoluteStrokeWidth strokeWidth={0} {...props} />
Pause.displayName = 'Pause'
