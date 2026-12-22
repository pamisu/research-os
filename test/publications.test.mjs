import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { searchPublications } from '../lib/types/kernel/publications.js'
import { paperKey, samePaper } from '../lib/types/kernel/paper-id.js'

test('look up published venues without mistaking a preprint DOI for the published version', async () => {
  const output = await searchPublications('public keywords', 2, async url => {
    assert.equal(url.host, 'api.openalex.org')
    assert.equal(url.searchParams.get('search'), 'public keywords')
    assert.match(url.searchParams.get('filter'), /conference\|journal/)
    return Response.json({ results: [{
      title: 'One study', authorships: [{ author: { display_name: 'Li' } }],
      doi: 'https://doi.org/10.48550/arXiv.1234.56789', publication_year: 2025,
      primary_location: { source: { display_name: 'Conference' },
        landing_page_url: 'https://example.org/record', pdf_url: 'file:///private' },
    }] })
  })
  assert.equal(output.candidates[0].doi, null)
  assert.equal(output.candidates[0].preprintDoi, '10.48550/arXiv.1234.56789')
  assert.equal(output.candidates[0].pdf, null)
  assert.equal(output.candidates[0].venue, 'Conference')
})

test('try a second publication index on failure, and distinguish missing results from negative evidence', async () => {
  const output = await searchPublications('Title', 2, async url => {
    if (url.host === 'api.openalex.org') return new Response('', {status: 429})
    assert.equal(url.host, 'api.crossref.org')
    assert.match(url.searchParams.get('filter'), /journal-article/)
    return Response.json({ message: { items: [{ title: ['Title'], author: [{family: 'Chen'}],
      'container-title': ['Journal'], published: { 'date-parts': [[2025]] }, DOI: '10.1234/abc' }] } })
  })
  assert.match(output.failures.join(), /429/)
  assert.equal(output.candidates[0].venue, 'Journal')
  assert.equal(output.candidates[0].year, 2025)
  const none = await searchPublications('x', 2, async () => { throw Error('private') })
  assert.deepEqual(none.candidates, [])
  assert.doesNotMatch(JSON.stringify(none), /private/)
  assert.match(none.next, /待核实/)
})

test('paper identifiers are exact and cannot choose arbitrary source files', () => {
  assert.equal(paperKey('doi:10.1234/X/y §2'), 'doi-10.1234%2Fx%2Fy')
  assert.equal(paperKey('@Foo §2'), 'bib-Foo')
  assert.equal(samePaper('arxiv:1234.5678', 'arxiv:1234.56789'), false)
  assert.equal(samePaper('arxiv:1234.5678', '1234.5678'), true)
  assert.equal(samePaper('doi:10.1234/abc', 'doi:10.1234/abc-def'), false)
  assert.equal(samePaper('arxiv:1234.5678v2', 'arxiv:1234.5678v1'), false)
  assert.equal(paperKey('../../other/files/foo.pdf'), null)
  for (const url of ['file:///private.pdf', 'https://aclanthology.org.example.com/x.pdf',
    'https://www.usenix.org/system/files/../../other.pdf', 'http://localhost/a.pdf']) {
    const r = spawnSync(process.execPath, ['codex/fulltext.mjs', url], {encoding: 'utf8'})
    assert.equal(r.status, 1)
    assert.match(r.stderr, /只读指定公开论文站点/)
  }
})
