import unittest
from app.word_launch import launch_values


class WordLaunchTests(unittest.TestCase):
    def test_invalid_export_does_not_stop_the_page(self):
        from streamlit.testing.v1 import AppTest
        app = AppTest.from_string('''
import streamlit as st
from app.case_ui import render_case_menu
st.session_state.update(case_code="X26.117", __word_return={"case_code":"X26.117"},
    __fc_applied_choice={"draft":{"unexpected":True}})
render_case_menu("Stima_epoca_decesso.py")
st.button("Procedi con la stima")
''').run()
        next(b for b in app.button if b.label == "Caso").click().run()
        self.assertFalse(app.exception)
        self.assertTrue(app.error)
        self.assertTrue(any(b.label == "Procedi con la stima" for b in app.button))

    def test_example_and_missing_data(self):
        v = launch_values(dict(mt_open='1', mt_case='X26.115', mt_date='17.10.2026',
            mt_time='14:25', mt_weight='85', mt_ta='11', mt_tr='17.1'))
        self.assertEqual(v['peso'], 85)
        self.assertEqual(v['input_data_rilievo'].isoformat(), '2026-10-17')
        self.assertEqual(v['rt_val'], 17.1)
        self.assertEqual(launch_values(dict(mt_open='1', mt_case='X26.115')),
                         dict(case_code='X26.115', usa_orario_custom=False))
        for extra in ({'mt_weight':'NaN'}, {'mt_date':'31.02.2026'}, {'mt_time':'99:00'}, {'mt_case':'bad'}):
            with self.assertRaises(ValueError):
                launch_values(dict(mt_open='1', **({'mt_case':'X26.115'} | extra)))

    def test_optional_word_placeholders_are_missing_not_zero(self):
        base = dict(mt_open='1', mt_case='X26.115')
        expected = dict(case_code='X26.115', usa_orario_custom=False)
        for raw in (None, '', '   ', '\r\n\t', 'da compilare', 'da ompilare',
                    ' DA\u00a0  OMPILARE \r\x07', 'XX', 'xxxx', '-', '--', '/',
                    '...', 'N.D.', 'nd', 'non rilevata', 'non disponibile',
                    'non misurato', 'non nota', 'non valutata'):
            for field in ('mt_weight', 'mt_ta', 'mt_tr', 'mt_date', 'mt_time'):
                with self.subTest(raw=raw, field=field):
                    self.assertEqual(launch_values({**base, field: raw}), expected)

    def test_missing_ambient_keeps_other_documented_measurements(self):
        values = launch_values(dict(mt_open='1', mt_case='X26.115',
            mt_weight='85', mt_ta='da ompilare', mt_tr='18,6'))
        self.assertEqual(values['peso'], 85.)
        self.assertEqual(values['rt_val'], 18.6)
        self.assertNotIn('ta_base_val', values)

    def test_numeric_validation_and_boundary_values_unchanged(self):
        base = dict(mt_open='1', mt_case='X26.115')
        for raw, expected in [('0', 0.), ('-0,5', -.5), ('-100', -100.),
                              ('100', 100.), ('11,5', 11.5), (' 12.3 ', 12.3)]:
            with self.subTest(raw=raw):
                self.assertEqual(launch_values({**base, 'mt_ta': raw})['ta_base_val'], expected)
        self.assertEqual(launch_values({**base, 'mt_tr': '0'})['rt_val'], 0.)
        self.assertEqual(launch_values({**base, 'mt_weight': '1000'})['peso'], 1000.)
        for field, raw in [('mt_weight', '0'), ('mt_weight', '-1'), ('mt_weight', '1001'),
                           ('mt_ta', '-101'), ('mt_ta', '101'), ('mt_tr', '-1'), ('mt_tr', '61')]:
            with self.subTest(field=field, raw=raw), self.assertRaises(ValueError):
                launch_values({**base, field: raw})
        for raw in ('abc', 'da ompilare 12', '12,3,4', '1 2', 'NaN', 'Inf', '-Inf', 12, False):
            for field in ('mt_weight', 'mt_ta', 'mt_tr'):
                with self.subTest(raw=raw, field=field), self.assertRaises(ValueError):
                    launch_values({**base, field: raw})

    def test_incomplete_datetime_never_binds_hour_to_default_date(self):
        base = dict(mt_open='1', mt_case='X26.115')
        for raw in (None, '', 'da compilare', 'gg.mm.aaaa', 'xx.xx.xxxx'):
            with self.subTest(raw=raw):
                values = launch_values({**base, 'mt_date': raw, 'mt_time': '14:25'})
                self.assertNotIn('input_data_rilievo', values)
                self.assertNotIn('input_ora_rilievo', values)
                self.assertFalse(values['usa_orario_custom'])
        for raw in (None, '', 'da compilare', 'hh:mm', 'xx:xx', '--:--'):
            with self.subTest(raw=raw):
                values = launch_values({**base, 'mt_date': '17.10.2026', 'mt_time': raw})
                self.assertEqual(values['input_data_rilievo'].isoformat(), '2026-10-17')
                self.assertNotIn('input_ora_rilievo', values)
                self.assertFalse(values['usa_orario_custom'])
        for extra in ({'mt_date': '31.02.2026'}, {'mt_time': '99:00'}, {'mt_request': 'xx'}, {'mt_case': 'xx'}):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                launch_values({**base, **extra})
        complete = launch_values({**base, 'mt_date': ' 17.10.2026 ', 'mt_time': ' 00:00 '})
        self.assertEqual(complete['input_ora_rilievo'], '00:00')
        self.assertTrue(complete['usa_orario_custom'])

    def test_word_values_feed_unchanged_cooling_validation_and_solver(self):
        import datetime
        from unittest.mock import patch
        from app.graphing_cooling import compute_cooling_state
        base = dict(mt_open='1', mt_case='X26.115', mt_weight='70', mt_tr='30')

        def cooling(values):
            return compute_cooling_state(input_rt=values.get('rt_val'),
                input_ta=values.get('ta_base_val'), input_w=values.get('peso'),
                input_tm=37.2, fattore_correzione=1.,
                data_ora_ispezione=datetime.datetime(2026, 10, 17, 14, 25),
                skip_warnings=True, cooling_options={})

        with patch('app.graphing_cooling.calcola_raffreddamento') as solver:
            missing = cooling(launch_values({**base, 'mt_ta': 'da ompilare'}))
            self.assertFalse(missing.raffreddamento_calcolabile)
            self.assertEqual(missing.validation_error, 'Manca la temperatura ambientale.')
            solver.assert_not_called()
        manual = cooling(dict(peso=70., rt_val=30., ta_base_val=20.))
        imported = cooling(launch_values({**base, 'mt_ta': '20,0'}))
        self.assertTrue(manual.raffreddamento_calcolabile)
        self.assertTrue(imported.raffreddamento_calcolabile)
        self.assertEqual((manual.t_min_raff_henssge, manual.t_max_raff_henssge, manual.qd_range_status),
                         (imported.t_min_raff_henssge, imported.t_max_raff_henssge, imported.qd_range_status))

    def test_actual_page_missing_ambient_does_not_reuse_previous_case(self):
        from pathlib import Path
        from streamlit.testing.v1 import AppTest
        import app.decimal_number_input_v2 as decimal_v2
        decimal_v2._renderer = None
        app = AppTest.from_file(str(Path(__file__).resolve().parents[1] / 'Stima_epoca_decesso.py'), default_timeout=30)
        app.run()
        app.session_state['ta_base_val'] = 22.
        app.session_state['ta_other_val'] = 22.
        app.query_params.update(mt_open='1', mt_case='X26.115', mt_weight='85', mt_tr='18,6',
                                mt_ta='da ompilare', mt_date='17.10.2026', mt_time='14:25')
        app.run()
        self.assertFalse(app.exception)
        self.assertFalse(any('Dati inviati da Word non validi' in e.value for e in app.error))
        self.assertEqual(app.session_state['case_code'], 'X26.115')
        self.assertIsNone(app.session_state['ta_base_val'])
        self.assertIsNone(app.session_state['ta_other_val'])
        self.assertEqual(app.session_state['peso'], 85.)
        self.assertEqual(app.session_state['rt_val'], 18.6)
        self.assertNotIn('mt_open', app.query_params)
        self.assertTrue(any(b.label == 'Procedi con la stima' for b in app.button))

    def test_new_launch_with_orphan_hour_warns_without_importing_it(self):
        from streamlit.testing.v1 import AppTest
        app = AppTest.from_string("""
import streamlit as st
from app.word_launch import prepare_word_launch
prepare_word_launch()
st.text('ready')
""")
        app.query_params.update(mt_open='1', mt_case='X26.115',
                                mt_date='da compilare', mt_time='14:25')
        app.run()
        self.assertFalse(app.exception)
        inputs = app.session_state['__case_pending_import']['inputs']
        self.assertNotIn('input_ora_rilievo', inputs)
        self.assertNotIn('input_data_rilievo', inputs)
        self.assertFalse(inputs['usa_orario_custom'])
        self.assertTrue(any('Ora dei rilievi non importata' in w.value for w in app.warning))
        self.assertNotIn('mt_open', app.query_params)

    def test_actual_page_prefill(self):
        from pathlib import Path
        from streamlit.testing.v1 import AppTest
        import app.decimal_number_input_v2 as decimal_v2
        decimal_v2._renderer = None
        app = AppTest.from_file(str(Path(__file__).resolve().parents[1] / 'Stima_epoca_decesso.py'), default_timeout=30)
        app.query_params.update(mt_open='1', mt_case='X26.115', mt_weight='85', mt_ta='11', mt_tr='17.1',
                                mt_date='17.10.2026', mt_time='14:25')
        app.run()
        self.assertFalse(app.exception)
        self.assertEqual(app.session_state['case_code'], 'X26.115')
        self.assertEqual(app.session_state['peso'], 85)
        self.assertEqual(app.session_state['rt_val'], 17.1)
        self.assertEqual(app.session_state['input_ora_rilievo'], '14:25')
        self.assertNotIn('mt_open', app.query_params)

    def test_word_result_binding_stale_inputs_and_normal_open(self):
        from app.word_launch import word_result
        from app.case_report import capture_report
        from app.case_file import decode_case, restored_inputs, CaseFileError
        token = 'a' * 32
        state = {'case_code': 'X26.115', 'peso':85, 'show_results':True,
                 '__desc_dettagliate_html':'<p>Risultato.</p>',
                 '__word_report_blocks':{'cooling':{'html':'<p>Risultato.</p>', 'text':'Risultato.', 'insert_when':'always'}}}
        capture_report(state, 'full')
        self.assertIsNone(word_result(state, 'full'))
        state['__word_return'] = {'request_id':token, 'case_code':'X26.115'}
        raw, filename = word_result(state, 'full')
        case = decode_case(raw)
        self.assertEqual(filename, 'stimaX26.115.json')
        self.assertEqual(case['word_return']['request_id'], token)
        self.assertNotIn('__word_return', restored_inputs(case))
        state['peso'] = 90
        self.assertIsNone(word_result(state, 'full'))
        state['case_code'] = 'X26.116'
        self.assertIsNone(word_result(state, 'full'))
        for invalid in ('../bad', 'a'*33):
            with self.assertRaises(ValueError):
                launch_values(dict(mt_open='1', mt_case='X26.115', mt_request=invalid))

    def test_normal_case_download_contains_report_in_word_session(self):
        from pathlib import Path
        from unittest.mock import patch
        from streamlit.testing.v1 import AppTest
        from app.case_file import encode_case
        import app.decimal_number_input_v2 as decimal_v2
        decimal_v2._renderer = None
        path = str(Path(__file__).resolve().parents[1] / 'Stima_epoca_decesso.py')
        app = AppTest.from_file(path, default_timeout=30).run()
        self.assertFalse(app.exception)
        with self.assertRaises(KeyError):
            app.session_state['__word_return']
        app.query_params.update(mt_open='1', mt_case='X26.115', mt_request='b'*32)
        app.run()
        self.assertEqual(app.session_state['__word_return']['request_id'], 'b'*32)
        app.session_state['selettore_macchie'] = 'Fisse'
        app.session_state['selettore_macchie_ui'] = 'Fisse'
        app.run()
        app.button(key='btn_stima').click().run()
        next(b for b in app.button if b.label == 'Caso').click()
        captured=[]
        def export(case):
            captured.append(case)
            return encode_case(case)
        with patch('app.case_ui.encode_case',side_effect=export):
            app.run()
        self.assertFalse(app.exception)
        self.assertTrue(captured)
        self.assertTrue(captured[-1]['report']['word_blocks'])
        labels=[b.proto.label for b in app.get('download_button')]
        self.assertIn('Scarica caso',labels)
        self.assertNotIn('Scarica riepilogo per Word',labels)
