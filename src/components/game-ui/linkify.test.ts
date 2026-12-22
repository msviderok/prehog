import { describe, expect, it } from 'vite-plus/test'
import { linkify } from './linkify'

describe('linkify', () => {
  it('finds addresses between words', () => {
    expect(linkify('see https://a.dev/x?y=1#z and http://b.dev')).toEqual([
      { text: 'see ' },
      { text: 'https://a.dev/x?y=1#z', href: 'https://a.dev/x?y=1#z' },
      { text: ' and ' },
      { text: 'http://b.dev', href: 'http://b.dev/' },
    ])
  })

  it('leaves the punctuation around an address alone', () => {
    expect(linkify('(https://a.dev/x).')).toEqual([
      { text: '(' },
      { text: 'https://a.dev/x', href: 'https://a.dev/x' },
      { text: ').' },
    ])
    expect(linkify('https://en.wikipedia.org/wiki/Hedgehog_(disambiguation)')[0]?.text).toBe(
      'https://en.wikipedia.org/wiki/Hedgehog_(disambiguation)',
    )
  })

  it('never links anything but http and https', () => {
    for (const text of ['javascript:alert(1)', 'data:text/html,hi', 'ftp://a.dev', 'https://', '<img src=x>', ''])
      expect(linkify(text).some((part) => part.href)).toBe(false)
  })

  it('keeps every character of the message', () => {
    const message = 'a\nhttps://a.dev, https:// "https://b.dev" <https://c.dev>!'
    expect(
      linkify(message)
        .map((part) => part.text)
        .join(''),
    ).toBe(message)
  })
})
