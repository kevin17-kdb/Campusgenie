"""Schedule, not a live building sensor. OU main campus only."""
from datetime import datetime, timezone, timedelta
import re

IST = timezone(timedelta(hours=5, minutes=30))
URL = 'https://www.osmania.ac.in/oulwebpage/LibHours.htm'
DAYS = 'monday tuesday wednesday thursday friday saturday sunday'.split()


def hours_question(q):
    return bool(re.search(r'\blibrar(?:y|ies)\b', q, re.I) and re.search(
        r'\b(open\w*|clos\w*|tim\w*|hours?|today|tomorrow|now|schedule|holidays?|sunday|saturday)\b', q, re.I))


def schedule(question, now=None):
    now = (now or datetime.now(IST)).astimezone(IST)
    question = question.lower()
    day = now + timedelta(days=int('tomorrow' in question))
    requested = next((i for i,name in enumerate(DAYS) if name in question),None)
    if requested is not None:
        day = now + timedelta(days=(requested-now.weekday())%7)
    special = day.weekday()==6 or (day.weekday()==5 and 8<=day.day<=14)
    start,end = (600,990) if special else (540,1260)
    window = '10 AM–4:30 PM' if special else '9 AM–9 PM'
    minutes = now.hour*60+now.minute
    if (day.month,day.day) in {(1,26),(8,15),(10,2)}:
        line = f"The OU main library is scheduled to be closed on {day:%a, %d %b}."
    elif day.date()!=now.date() or requested is not None:
        line = f"OU main library hours for {day:%a, %d %b} are normally {window} IST."
    else:
        status = 'open' if start<=minutes<end else 'closed'
        line = (f"By the regular schedule, the OU main library is {status} now "
                f"({now:%a, %d %b, %I:%M %p} IST). Today’s usual hours are {window}.")
    note = ('Regular hours are 9 AM–9 PM Monday through Saturday, except second Saturdays. '
            'On Sundays, second Saturdays and most public holidays, hours are 10 AM–4:30 PM. '
            'Exam hours can extend to 11 PM. The library lists closures for Republic Day, Holi, '
            'Independence Day, Gandhi Jayanti and Deepavali.')
    return (line+' [1] This is a schedule estimate. Exam periods and holidays can change it.',
            'Published hours · IST', [dict(title='OU main library · Timings and holidays',url=URL,excerpt=note)])
