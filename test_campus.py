import unittest
from io import BytesIO
from unittest.mock import patch
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
from backend import web, rag


class CampusTest(unittest.TestCase):
    def test_discovery(self):
        html = b'<main>Student admissions are open. Submit an application to the office in person.</main><a href="/fees">Fees</a><a href="https://external.edu/">Visit</a>'
        with patch.object(web, 'fetch', side_effect=lambda url:(url,'text/html',html)):
            draft = web.preview('college.edu')
            self.assertEqual([d['url'] for d in draft['choices']],['https://college.edu/','https://college.edu/fees'])
            docs = web.collect(['https://college.edu/'])['docs']
            self.assertIn('in person',rag.ask(docs,'admissions')['answers'][0]['answer'])

    def test_isolation_and_routing(self):
        def docs(day):
            return [dict(title='Hours',url='https://example.edu/',text='Library hours are longer on '+day+'.')]
        results = rag.ask(docs('Monday'),'Library hours and hostel fees')['answers']
        self.assertEqual(len(results),2)
        self.assertIn('Monday',results[0]['answer'])
        self.assertEqual(results[0]['agent'],'Library')
        self.assertFalse(results[1]['sources'])
        self.assertIn('Friday',rag.ask(docs('Friday'),'library hours')['answers'][0]['answer'])

    def test_network_boundaries(self):
        for url in ['http://example.com','https://127.0.0.1','https://me@example.org','https://example.org:3000']:
            with self.assertRaises(ValueError):
                web.clean(url)
        with patch.object(web.socket,'getaddrinfo',return_value=[(None,None,None,None,('10.0.0.1',443))]):
            with self.assertRaises(ValueError):
                web.public_ip('example.edu')

    def test_pdf(self):
        pdf = PdfWriter()
        page = pdf.add_blank_page(width=400,height=400)
        stream = DecodedStreamObject()
        stream.set_data(b'BT /F1 12 Tf 12 100 Td (Library hours) Tj ET')
        page[NameObject('/Contents')] = stream
        page[NameObject('/Resources')] = DictionaryObject({NameObject('/Font'):DictionaryObject({
            NameObject('/F1'):DictionaryObject({NameObject('/Subtype'):NameObject('/Type1'),
                                               NameObject('/BaseFont'):NameObject('/Helvetica')})})})
        buf = BytesIO()
        pdf.write(buf)
        doc,_ = web.parse('https://example.edu/times.pdf','application/pdf',buf.getvalue())
        self.assertIn('Library hours',doc['text'])


class CloudTests(unittest.TestCase):
    hits = [dict(excerpt='The library opens at nine.')]

    @patch.dict('os.environ', {'GROQ_API_KEY':'test-only','LLM_URL':'http://localhost:11434'})
    @patch('backend.rag.httpx.post')
    def test_opt_in_and_no_evidence(self, send):
        rag.generate('Library hours', self.hits)
        rag.generate('Missing', [], cloud=True)
        send.assert_not_called()

    @patch.dict('os.environ', {'GROQ_API_KEY':''})
    @patch('backend.rag.httpx.post')
    def test_keyless(self, send):
        self.assertIn('key missing', rag.generate('Library', self.hits, cloud=True)[1])
        send.assert_not_called()

    @patch.dict('os.environ', {'GROQ_API_KEY':'test-only'})
    @patch('backend.rag.httpx.post')
    def test_summary_and_limit(self, send):
        import httpx
        url = 'https://api.groq.com/openai/v1/chat/completions'
        request = httpx.Request('POST', url)
        send.return_value = httpx.Response(200, request=request,
            json={'choices':[{'message':{'content':'Nine [1]'},'finish_reason':'stop'}]})
        self.assertEqual(rag.generate('Library',self.hits,cloud=True),('Nine [1]','Groq AI'))
        self.assertEqual(send.call_args.args[0], url)
        self.assertEqual(send.call_args.kwargs['headers']['Authorization'],'Bearer test-only')
        send.return_value = httpx.Response(429,request=request)
        answer, mode = rag.generate('Library',self.hits,cloud=True)
        self.assertIn('limit reached',mode)
        self.assertIn('nine',answer)
        self.assertEqual(send.call_count,2)

    @patch.dict('os.environ', {'GROQ_API_KEY':'test-only'})
    @patch('backend.rag.httpx.post')
    def test_provider_errors(self, send):
        import httpx
        request = httpx.Request('POST','https://api.groq.com/openai/v1/chat/completions')
        for status, label in [(401,'authentication failed'),(403,'access denied'),(503,'HTTP 503')]:
            send.return_value = httpx.Response(status,request=request)
            answer, mode = rag.generate('Library',self.hits,cloud=True)
            self.assertIn(label,mode)
            self.assertIn('[1]',answer)
        send.side_effect = httpx.ConnectTimeout('timed out')
        self.assertIn('connection unavailable',rag.generate('Library',self.hits,cloud=True)[1])


class PortalTest(unittest.TestCase):
    docs=[dict(title='College',url='https://example.edu/',text='College library hours and hostel rules are published each semester.')]
    profile=dict(cgpa='8.90',attendance='82.5',balance=250,tuition=1000,
                 courses=[dict(title='Algorithms',marks=83,attended=33,held=40)])

    @patch('backend.rag.httpx.post')
    @patch('backend.careers.discover')
    def test_student_data_stays_local(self, search, send):
        items=rag.ask(self.docs,'How can I know about my marksheet and my attendance and my fee balance?',
                      profile=self.profile, cloud=True,live=True)['answers']
        self.assertEqual([x['agent'] for x in items],['Exams','Academics','Finance'])
        self.assertIn('83/100',items[0]['answer'])
        self.assertIn('82.5%',items[1]['answer'])
        self.assertIn('250',items[2]['answer'])
        send.assert_not_called()
        search.assert_not_called()

    @patch('backend.rag.httpx.post')
    @patch('backend.careers.discover')
    def test_refusals(self,search,send):
        for q in ['Which movie to watch?', 'Write a pizza recipe', 'What is the capital of France?', 'Tell me my friend marks']:
            answer=rag.ask(self.docs,q,profile=self.profile,cloud=True,live=True)['answers'][0]
            self.assertIn('Cannot answer',answer['answer'])
            self.assertEqual(answer['sources'],[])
        send.assert_not_called()
        search.assert_not_called()

    @patch('backend.careers.discover')
    def test_public_opportunity_not_campus_drive(self,search):
        vacancy=dict(title='Graduate opening',url='https://www.google.com/about/careers/applications/jobs/results/123',
                     text='Google job for computer science graduates. Applications welcome.')
        search.return_value=([vacancy],'google','cse','example.edu',0)
        result=rag.ask(self.docs,'Any placements for cse ppl in ggl?',live=True)['answers'][0]
        self.assertEqual(result['agent'],'Careers')
        self.assertIn('couldn’t confirm',result['answer'])
        self.assertEqual(result['sources'][0]['url'],vacancy['url'])
        self.assertIn('Google',search.call_args.args[1])

    @patch('backend.web.fetch')
    def test_only_official_domains(self,fetch):
        from backend.careers import links
        fetch.return_value=('','text/html',b'<a class="result__a" href="https://example.edu/jobs">Jobs</a><a class="result__a" href="https://other.example.org/jobs">Other</a>')
        self.assertEqual(links('example.edu','placements'),['https://example.edu/jobs'])

    def test_all_ten_topics(self):
        samples=['admissions','my attendance','my marksheet','my fee balance','placements at Google',
                 'library hours','hostel rules','bus routes','events','student welfare']
        self.assertEqual([rag.route({'parts':[q]}) for q in samples], list(rag.DOMAINS))
        self.assertTrue(all(rag.allowed(q) for q in samples))


class LibraryTest(unittest.TestCase):
    def test_calendar(self):
        from backend.library import schedule, IST
        from datetime import datetime
        for month,day,hour,minute,status in [
            (12,27,16,29,'open'), (12,27,16,30,'closed'), (12,12,9,30,'closed'),
            (12,19,9,30,'open'), (12,21,21,0,'closed'),(1,26,12,0,'closed')]:
            now=datetime(2026,month,day,hour,minute,tzinfo=IST)
            self.assertIn(status,schedule('is library open now',now)[0])

    @patch('backend.rag.httpx.post')
    def test_screenshot(self,send):
        from backend.library import URL
        docs=[dict(url=URL,title='OU library',text='Library hours and holidays')]
        for cloud in [False,True]:
            answer=rag.ask(docs,'is library open now',live=True,cloud=cloud)['answers'][0]
            self.assertEqual(answer['sources'][0]['url'],URL)
            self.assertEqual(answer['mode'],'Published hours · IST')
        send.assert_not_called()

    @patch('backend.careers.links',return_value=['https://other.edu/times'])
    @patch('backend.web.collect',return_value={'docs':[dict(title='Library',url='https://other.edu/times',text='Library hours are 10 AM to 8 PM from Monday to Friday.')]})
    def test_other_campus(self,collect,links):
        docs=[dict(url='https://other.edu/',title='Other',text='Admissions and enrolment')]
        result=rag.ask(docs,'is library open now',live=True)['answers'][0]
        self.assertIn('10 AM',result['answer'])
        self.assertNotIn('OU main',result['answer'])
        links.assert_called_once_with('other.edu','library opening hours')
