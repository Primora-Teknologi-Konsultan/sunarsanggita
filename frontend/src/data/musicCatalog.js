import { initialStudios } from '@/data/studios'

export const instrumentNames = ['Drum', 'Gitar', 'Keyboard', 'Piano', 'Vocal']
export const physicalStudioNames = initialStudios.map((studio) => studio.name)
export const scheduleLocationNames = [...physicalStudioNames, 'Visit']
