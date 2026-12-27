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
