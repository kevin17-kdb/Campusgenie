import json
import unittest
from io import BytesIO
from unittest.mock import patch
from backend import openings, rag

QUERY = 'are there any internships right now for cse'
DOCS = [dict(title='Admissions',url='https://college.edu/',text='Admissions office contact')]
ROW = dict(text='Software Engineer Intern',categories=dict(location='Bangalore'),
           hostedUrl='https://jobs.lever.co/Wayground/example',
           descriptionPlain='Currently pursuing a degree. Stipend INR 20000 per month.')


@patch('backend.careers.links',return_value=[])
class Internships(unittest.TestCase):
    def setUp(self):
        openings._cache.clear()
        self.addCleanup(openings._cache.clear)

    def test_filters(self,_):
        sample=ROW|dict(descriptionPlain='A great degree of autonomy. This is a 6-month internship.')
        job=openings.listing('wayground',sample,QUERY,'cse','2026-12-28')['job']
        self.assertFalse(job['eligibility'])
        self.assertIn('6-month',job['duration'])
        for changes in [dict(text='Internal Audit'),dict(text='Marketing Intern'),
                        dict(validThrough='2020-01-01'),dict(categories=dict(location='Boston')),
                        dict(hostedUrl='javascript:alert(1)'),dict(hostedUrl='https://example.org/')]:
            self.assertIsNone(openings.listing('wayground',ROW|changes,QUERY,'cse','2026-12-28'))
        self.assertIsNone(openings.listing('wayground',ROW,QUERY+' in Hyderabad','cse','2026-12-28'))

    @patch('backend.openings.read_board')
    def test_question(self,read,_):
        def boards(key):
            if key=='wayground':
                return [ROW,ROW]
            if key=='rubrik':
                return [dict(title='Developer Intern',location={'name':'India'},absolute_url='https://www.rubrik.com/jobs/1')]
            raise TimeoutError()
        read.side_effect=boards
        result=rag.ask(DOCS,QUERY,live=True)['answers'][0]
        self.assertEqual(len(result['sources']),2)
        self.assertIn('2 of 11',result['answer'])
        self.assertIn('BM25+',result['mode'])
        self.assertIn('couldn’t confirm',result['answer'])
        self.assertEqual({s['job']['provider'] for s in result['sources']},{'Greenhouse','Lever'})
        self.assertIn('20000',next(s['job']['stipend'] for s in result['sources'] if s['job']['company']=='Wayground'))

    @patch.dict('os.environ',GROQ_API_KEY='test')
    @patch('backend.rag.httpx.post')
    @patch('backend.openings.read_board',return_value=[ROW])
    def test_named_and_groq(self,read,send,_):
        import httpx
        send.return_value=httpx.Response(200,request=httpx.Request('POST','https://api.groq.com/openai/v1/chat/completions'),json={'choices':[dict(finish_reason='stop',message=dict(content='Internship [1]'))]})
        answer=rag.ask(DOCS,QUERY+' at Wayground',cloud=True,live=True)['answers'][0]
        read.assert_called_once_with('wayground')
        self.assertIn('Software Engineer Intern',json.dumps(send.call_args.kwargs['json']))
        self.assertIn('Internship [1]',answer['answer'])
        self.assertIn('Groq AI',answer['mode'])

    @patch('backend.openings.read_board',side_effect=TimeoutError)
    def test_off_and_failure(self,read,_):
        rag.ask(DOCS,QUERY,live=False)
        rag.ask(DOCS,QUERY+' on campus',live=True)
        read.assert_not_called()
        answer=rag.ask(DOCS,QUERY,live=True)['answers'][0]
        self.assertFalse(answer['sources'])
        self.assertIn('unreachable',answer['answer'])
        self.assertIn('Search Internshala',[a['label'] for a in answer['links']])
