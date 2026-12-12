"""Local unit tests only. No fixture data is used by the application."""
import os
import unittest
from datetime import date, timedelta
from unittest.mock import patch
from fastapi.testclient import TestClient
from main import app, Profile, normalize, dedupe, extract_rows, canonical, safe_url, provider_events

class CoreTests(unittest.TestCase):
    def setUp(self):
        self.profile=Profile(skills='Python, React', interests='AI', education='B.Tech',graduation_year=2029,location='India, Delhi',category='Internship',mode='Remote')
        self.row=dict(title='Test listing',organization='Test organization',deadline=(date.today()+timedelta(days=10)).isoformat(),eligibility='B.Tech graduating 2029',description='AI and Python',location='India',mode='remote',status='open',application_url='https://example.com/apply/1',source_url='https://example.com/listing/1')
    def test_ranking_and_missing(self):
        rows,stats=normalize([self.row],'Internship','Test',self.profile)
        self.assertEqual(rows[0]['match_score'],83)
        self.assertEqual(rows[0]['rewards'],'Unknown')
        self.assertEqual(stats['invalid'],0)
        self.assertEqual(len(rows[0]['plan']),4)
    def test_expiry_and_duplicates(self):
        expired={**self.row,'deadline':'2000-01-01'}
        closed={**self.row,'status':'closed'}
        duplicate={**self.row,'application_url':self.row['application_url']+'?utm_source=test'}
        rows,stats=normalize([self.row,expired,closed,duplicate],'Internship','Test',self.profile)
        self.assertEqual(stats['expired'],2)
        self.assertEqual(len(dedupe(rows)),1)
    def test_unknown_deadline_not_dropped(self):
        rows,_=normalize([{**self.row,'deadline':None,'status':'unknown'}],'Internship','Test',self.profile)
        self.assertEqual(rows[0]['deadline'],'Unknown')
        self.assertEqual(rows[0]['status'],'Status unknown')
    def test_invalid_links(self):
        self.assertIsNone(safe_url('javascript:alert(1)'))
        self.assertIsNone(safe_url('https://x:y@example.com'))
        rows,stats=normalize([{**self.row,'application_url':None}],'Internship','Test',self.profile)
        self.assertEqual(rows,[]); self.assertEqual(stats['invalid'],1)
    def test_payload(self):
        self.assertEqual(extract_rows('```json\n{"opportunities": []}\n```'),[])
        with self.assertRaises(ValueError): extract_rows({'message':'not a result'})
    def test_canonical(self):
        self.assertEqual(canonical('https://EXAMPLE.com/path/?utm_campaign=x&a=1#x'),'https://example.com/path?a=1')
    def test_api_health_missing_key(self):
        with patch.dict(os.environ,{'TINYFISH_API_KEY':''}):
            client=TestClient(app)
            self.assertEqual(client.get('/api/health').json(),{'status':'ok','configured':False})
            self.assertEqual(client.post('/api/discover',json={}).status_code,503)
            self.assertEqual(client.post('/api/discover',json={'category':'invalid'}).status_code,422)

class StreamParserTests(unittest.IsolatedAsyncioTestCase):
    async def test_sse(self):
        class Lines:
            async def aiter_lines(self):
                for line in [': keep-alive','data: {"type":"STARTED"}','','data: {"type":"COMPLETE",','data: "status":"COMPLETED","resultJson":{"opportunities":[]}}','']:
                    yield line
        events=[event async for event in provider_events(Lines())]
        self.assertEqual([e['type'] for e in events],['STARTED','COMPLETE'])
        self.assertEqual(events[-1]['resultJson'],{'opportunities':[]})
