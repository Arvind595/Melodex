import { beforeEach, describe, expect, it } from 'vitest'
import { artistSearch, bohemianStudio, operaGroup, underPressure } from '../test/fixtures'
import { createBackup, importBackup, parseBackup, sanitizeItem, toCsv, toPlainText } from './backup'
import {
  addTags,
  addToList,
  createList,
  deleteTag,
  moveInList,
  removeItems,
  renameTag,
  restoreSnapshot,
  saveEntity,
  updateItem,
} from './collection'
import { db } from './db'
import { mapArtist, mapRecording, mapReleaseGroup } from './musicbrainz/mappers'
import { normalizeSettings } from './settings'

const song = mapRecording(bohemianStudio)
const duet = mapRecording(underPressure)
const album = mapReleaseGroup(operaGroup)
const artist = mapArtist(artistSearch.artists[0])

beforeEach(async () => {
  await db.items.clear()
  await db.lists.clear()
})

describe('collection', () => {
  it('saves entities with user fields and strips search-only data', async () => {
    const item = await saveEntity(song, { tags: [' Road Trip ', 'road trip'], rating: 9 })
    expect(item.key).toBe(`recording:${song.mbid}`)
    expect(item.tags).toEqual(['road trip'])
    expect(item.rating).toBe(5)
    expect('score' in item).toBe(false)
    expect(await db.items.count()).toBe(1)
  })

  it('keeps richer data and user edits when saved again', async () => {
    await saveEntity(song)
    await updateItem(`recording:${song.mbid}`, { notes: 'Best live at Wembley', rating: 4 })
    await saveEntity({ ...song, genres: [], album: undefined })
    const stored = await db.items.get(`recording:${song.mbid}`)
    expect(stored).toMatchObject({
      notes: 'Best live at Wembley',
      rating: 4,
      album: 'A Night at the Opera',
    })
    expect(stored?.genres.length).toBeGreaterThan(0)
  })

  it('removes items from lists and can undo', async () => {
    const a = await saveEntity(song)
    const b = await saveEntity(duet)
    const list = await createList('Queen essentials', '', [a.key, b.key])
    const snapshot = await removeItems([a.key])
    expect(await db.items.count()).toBe(1)
    expect((await db.lists.get(list.id))?.itemKeys).toEqual([b.key])
    await restoreSnapshot(snapshot)
    expect(await db.items.count()).toBe(2)
    expect((await db.lists.get(list.id))?.itemKeys).toEqual([a.key, b.key])
  })

  it('adds, reorders and dedupes list entries', async () => {
    const keys = (await Promise.all([saveEntity(song), saveEntity(duet), saveEntity(album)])).map(
      (i) => i.key,
    )
    const list = await createList('  ', 'desc')
    expect(list.name).toBe('Untitled set')
    expect(await addToList(list.id, keys)).toBe(3)
    expect(await addToList(list.id, [keys[0]])).toBe(0)
    await moveInList(list.id, 2, 0)
    expect((await db.lists.get(list.id))?.itemKeys).toEqual([keys[2], keys[0], keys[1]])
  })

  it('renames and deletes tags everywhere', async () => {
    const a = await saveEntity(song, { tags: ['rock'] })
    const b = await saveEntity(artist)
    await addTags([a.key, b.key], ['Classic'])
    expect(await renameTag('classic', 'Classics')).toBe(2)
    expect((await db.items.get(b.key))?.tags).toEqual(['classics'])
    expect(await deleteTag('rock')).toBe(1)
    expect((await db.items.get(a.key))?.tags).toEqual(['classics'])
  })
})

describe('backup', () => {
  it('round-trips through JSON', async () => {
    const a = await saveEntity(song, { tags: ['favourite'] })
    await saveEntity(album)
    await createList('Mine', '', [a.key])
    const json = JSON.stringify(await createBackup())
    await db.items.clear()
    await db.lists.clear()

    const parsed = parseBackup(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const summary = await importBackup(parsed.backup, 'merge')
    expect(summary).toMatchObject({ added: 2, lists: 1 })
    expect((await db.items.get(a.key))?.tags).toEqual(['favourite'])
  })

  it('merges by most recent edit and combines tags', async () => {
    const a = await saveEntity(song, { tags: ['local'] })
    const backup = await createBackup(false)
    backup.items[0] = {
      ...backup.items[0],
      tags: ['remote'],
      notes: 'from phone',
      updatedAt: a.updatedAt + 1000,
    }
    const summary = await importBackup(backup, 'merge')
    expect(summary.updated).toBe(1)
    expect(await db.items.get(a.key)).toMatchObject({
      notes: 'from phone',
      tags: ['local', 'remote'],
    })
  })

  it('replaces the collection in replace mode', async () => {
    await saveEntity(song)
    const backup = await createBackup(false)
    await saveEntity(album)
    await importBackup(backup, 'replace')
    expect(await db.items.count()).toBe(1)
  })

  it('rejects foreign files and skips broken items', () => {
    expect(parseBackup('nope')).toEqual({ ok: false, error: 'This file is not valid JSON.' })
    expect(parseBackup('{"format":"other"}')).toMatchObject({ ok: false })
    expect(parseBackup('{"format":"melodex-backup","version":99}')).toMatchObject({ ok: false })
    const result = parseBackup(
      JSON.stringify({
        format: 'melodex-backup',
        version: 1,
        items: [
          { type: 'recording', mbid: 'not-an-id', title: 'x' },
          { ...song, rating: 3 },
        ],
        lists: [{ id: 'l1', name: 'ok', itemKeys: ['a', 'a', 3] }],
      }),
    )
    expect(result).toMatchObject({ ok: true, skipped: 1 })
    if (result.ok) {
      expect(result.backup.items[0]).toMatchObject({
        key: `recording:${song.mbid}`,
        rating: 3,
        tags: [],
      })
      expect(result.backup.lists[0].itemKeys).toEqual(['a'])
    }
  })

  it('sanitises unsafe links', () => {
    const item = sanitizeItem({
      ...song,
      links: { spotify: 'javascript:alert(1)', youtube: 'https://youtu.be/x' },
    })
    expect(item?.links).toEqual({ youtube: 'https://youtu.be/x' })
  })

  it('exports CSV and plain text', async () => {
    const a = await saveEntity({ ...song, title: 'Song, "quoted"' }, { tags: ['a', 'b'] })
    const csv = toCsv([a])
    expect(csv.split('\r\n')[0]).toMatch(/^Type,Title,Artist/)
    expect(csv).toContain('"Song, ""quoted"""')
    expect(csv).toContain('a; b')
    expect(toPlainText([a])).toBe('Queen - Song, "quoted"')
  })
})

describe('settings', () => {
  it('fills defaults and repairs bad values', () => {
    const s = normalizeSettings({
      theme: 'neon',
      services: [
        { id: 'deezer', enabled: false },
        { id: 'unknown' },
        { id: 'deezer', enabled: true },
      ],
      defaultService: 'nope',
      region: 'IND',
    })
    expect(s.theme).toBe('system')
    expect(s.services[0]).toEqual({ id: 'deezer', enabled: false })
    expect(s.services.some((x) => x.id === 'spotify')).toBe(true)
    expect(s.services.filter((x) => x.id === 'deezer')).toHaveLength(1)
    expect(s.defaultService).toBe('spotify')
    expect(s.region).toMatch(/^[a-z]{2}$/)
  })
})
