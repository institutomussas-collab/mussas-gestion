import React, { useState, useEffect } from 'react';
import { db } from '../config/firebase';
import { collection, getDocs, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { GraduationCap, Plus, Edit, Trash2, Send, DollarSign, Phone, Download, Calendar } from 'lucide-react';

const PLANTEL_BASE = [
  { nombre: 'Candela Rondo', disciplina: 'Urban Crew', telefono: '', modalidadCobro: 'VALOR_HORA', valorHora: 0, porcentaje: 0, montoFijo: 0, clases: ['Urban Crew'] },
  { nombre: 'Anabella Sánchez', disciplina: 'Baile +40', telefono: '', modalidadCobro: 'VALOR_HORA', valorHora: 0, porcentaje: 0, montoFijo: 0, clases: ['Baile +40'] },
  { nombre: 'Victoria Barone', disciplina: 'Comedia Musical Infantil', telefono: '', modalidadCobro: 'PORCENTAJE', valorHora: 0, porcentaje: 50, montoFijo: 0, clases: ['Comedia Musical'] },
  { nombre: 'Liliana Campos', disciplina: 'Clásico', telefono: '', modalidadCobro: 'PORCENTAJE', valorHora: 0, porcentaje: 60, montoFijo: 0, clases: ['Danza Clásica'] },
  { nombre: 'Sol Uva', disciplina: 'Gimnasia Rítmica', telefono: '', modalidadCobro: 'VALOR_HORA', valorHora: 0, porcentaje: 0, montoFijo: 0, clases: ['Gimnasia Rítmica'] },
  { nombre: 'Micaela García', disciplina: 'Profesorado de Jazz / Jazz Juvenil / Teens / Principiante', telefono: '', modalidadCobro: 'MONTO_FIJO', valorHora: 0, porcentaje: 0, montoFijo: 70000, clases: ['Profesorado de Jazz'] },
  { nombre: 'Martina De Simone', disciplina: 'Coreo Infantil / Babies', telefono: '', modalidadCobro: 'VALOR_HORA', valorHora: 0, porcentaje: 0, montoFijo: 0, clases: ['Coreo Infantil', 'Coreo Babys'] }
];

export default function Profesores() {
  const [profesores, setProfesores] = useState([]);
  const [clasesCatalogo, setClasesCatalogo] = useState([]);
  const [pagosProfes, setPagosProfes] = useState([]);
  const [profSelId, setProfSelId] = useState('');

  // Modal Crear / Editar Profesor
  const [modalProf, setModalProf] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const formProfInicial = {
    nombre: '',
    disciplina: '',
    telefono: '',
    direccion: '',
    modalidadCobro: 'VALOR_HORA',
    valorHora: 0,
    porcentaje: 0,
    montoFijo: 0,
    clases: []
  };
  const [formProf, setFormProf] = useState(formProfInicial);

  // Modal Registrar Pago a Profesor
  const [modalPago, setModalPago] = useState(false);
  const formPagoInicial = {
    fecha: new Date().toISOString().split('T')[0],
    periodo: new Date().toISOString().slice(0, 7), // YYYY-MM
    importe: '',
    metodo: 'EFECTIVO',
    notas: ''
  };
  const [formPago, setFormPago] = useState(formPagoInicial);

  useEffect(() => {
    cargarTodo();
  }, []);

  const cargarTodo = async () => {
    try {
      const [qProf, qClases, qPagos] = await Promise.all([
        getDocs(collection(db, 'profesores')),
        getDocs(collection(db, 'clases')),
        getDocs(collection(db, 'pagos_profesores'))
      ]);
      const listaP = qProf.docs.map(d => ({ id: d.id, ...d.data() }));
      setProfesores(listaP);
      if (listaP.length > 0 && !profSelId) setProfSelId(listaP[0].id);

      setClasesCatalogo(qClases.docs.map(d => ({ id: d.id, ...d.data() })));
      const listaPagos = qPagos.docs.map(d => ({ id: d.id, ...d.data() }));
      listaPagos.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
      setPagosProfes(listaPagos);
    } catch (error) {
      console.error('Error al cargar profesores:', error);
    }
  };

  const cargarPlantelInicial = async () => {
    if (!window.confirm('¿Querés cargar los 7 profesores base (sin Candela Rivas ni Sofía Pérez)?')) return;
    try {
      for (const p of PLANTEL_BASE) {
        const yaExiste = profesores.some(ex => ex.nombre.toLowerCase() === p.nombre.toLowerCase());
        if (!yaExiste) {
          await addDoc(collection(db, 'profesores'), p);
        }
      }
      cargarTodo();
    } catch (e) {
      alert('Error al cargar plantel: ' + e.message);
    }
  };

  const abrirModalNuevo = () => {
    setFormProf(formProfInicial);
    setEditandoId(null);
    setModalProf(true);
  };

  const abrirModalEditar = (p) => {
    setEditandoId(p.id);
    setFormProf({
      ...formProfInicial,
      ...p,
      clases: Array.isArray(p.clases) ? p.clases : []
    });
    setModalProf(true);
  };

  const toggleClaseProf = (nombreClase) => {
    const tiene = formProf.clases.includes(nombreClase);
    setFormProf({
      ...formProf,
      clases: tiene ? formProf.clases.filter(c => c !== nombreClase) : [...formProf.clases, nombreClase]
    });
  };

  const guardarProfesor = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formProf,
        valorHora: Number(formProf.valorHora || 0),
        porcentaje: Number(formProf.porcentaje || 0),
        montoFijo: Number(formProf.montoFijo || 0)
      };
      if (editandoId) {
        await updateDoc(doc(db, 'profesores', editandoId), payload);
      } else {
        const ref = await addDoc(collection(db, 'profesores'), payload);
        setProfSelId(ref.id);
      }
      setModalProf(false);
      cargarTodo();
    } catch (error) {
      alert('Error al guardar: ' + error.message);
    }
  };

  const eliminarProfesor = async (id, nombre) => {
    if (!window.confirm(`¿Seguro que querés eliminar a ${nombre}?`)) return;
    try {
      await deleteDoc(doc(db, 'profesores', id));
      if (profSelId === id) setProfSelId('');
      cargarTodo();
    } catch (error) {
      alert('Error al eliminar: ' + error.message);
    }
  };

  const guardarPago = async (e) => {
    e.preventDefault();
    if (!profActual) return;
    try {
      await addDoc(collection(db, 'pagos_profesores'), {
        profesorId: profActual.id,
        profesorNombre: profActual.nombre,
        fecha: formPago.fecha,
        periodo: formPago.periodo,
        importe: Number(formPago.importe || 0),
        metodo: formPago.metodo,
        notas: formPago.notas
      });
      setModalPago(false);
      setFormPago(formPagoInicial);
      cargarTodo();
    } catch (error) {
      alert('Error al registrar pago: ' + error.message);
    }
  };

  const eliminarPago = async (id) => {
    if (!window.confirm('¿Eliminar este registro de pago?')) return;
    try {
      await deleteDoc(doc(db, 'pagos_profesores', id));
      cargarTodo();
    } catch (error) {
      alert('Error al eliminar pago: ' + error.message);
    }
  };

  const enviarLiquidacionWsp = (p, pagosDeP) => {
    const ultimo = pagosDeP[0];
    const detalle = ultimo
      ? `Último pago registrado (${ultimo.periodo}): $${Number(ultimo.importe).toLocaleString()} (${ultimo.metodo === 'EFECTIVO' ? 'Efectivo' : 'Transferencia'}).`
      : 'Te enviamos tu resumen de liquidación mensual de Mussas.';
    const mensaje = `¡Hola ${p.nombre}! ${detalle} ¡Muchas gracias por tu trabajo en Mussas!`;
    const num = (p.telefono || '').replace(/\D/g, '');
    window.open(`https://api.whatsapp.com/send?phone=${num}&text=${encodeURIComponent(mensaje)}`, '_blank');
  };

  const describirModalidad = (p) => {
    if (p.modalidadCobro === 'PORCENTAJE') return `${p.porcentaje || 0}% por alumna / clase`;
    if (p.modalidadCobro === 'MONTO_FIJO') return `$${Number(p.montoFijo || 0).toLocaleString()} fijo`;
    return `$${Number(p.valorHora || 0).toLocaleString()} / hora`;
  };

  const profActual = profesores.find(p => p.id === profSelId) || profesores[0] || null;
  const pagosDeProfActual = profActual ? pagosProfes.filter(pg => pg.profesorId === profActual.id) : [];
  const totalAbonadoProf = pagosDeProfActual.reduce((acc, pg) => acc + Number(pg.importe || 0), 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 style={{ color: '#fff', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <GraduationCap color="#ff0055" /> Profesores & Honorarios
          </h2>
          <p style={{ margin: '4px 0 0 0', color: '#888', fontSize: '13px' }}>
            Editá valores hora o % manualmente cuando haya aumentos y llevá el historial de pagos por docente.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {profesores.length === 0 && (
            <button onClick={cargarPlantelInicial} style={btnSecondary}>
              <Download size={16} /> Cargar Plantel Base
            </button>
          )}
          <button onClick={abrirModalNuevo} style={btnPrimary}>
            <Plus size={18} /> Cargar Profesor
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
        {/* Listado de Profesores */}
        <div style={cardStyle}>
          <h3 style={{ color: '#ff0055', marginTop: 0 }}>Plantel ({profesores.length})</h3>
          {profesores.length === 0 ? (
            <p style={{ color: '#888', fontSize: '13px' }}>Todavía no hay profesores cargados.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '560px', overflowY: 'auto' }}>
              {profesores.map(p => (
                <div
                  key={p.id}
                  onClick={() => setProfSelId(p.id)}
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    backgroundColor: profActual && p.id === profActual.id ? '#ff0055' : '#222',
                    border: '1px solid #333',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <strong style={{ color: '#fff', fontSize: '14px' }}>{p.nombre}</strong>
                    <div style={{ fontSize: '11px', color: '#eee', marginTop: '2px' }}>
                      {describirModalidad(p)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '5px' }}>
                    <button onClick={(e) => { e.stopPropagation(); abrirModalEditar(p); }} title="Editar / Cambiar valor hora o %" style={btnIcon}>
                      <Edit size={14} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); eliminarProfesor(p.id, p.nombre); }} title="Eliminar" style={btnIconDelete}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Ficha del Profesor Seleccionado + Pagos Abonados */}
        <div style={cardStyle}>
          {!profActual ? (
            <p style={{ color: '#888' }}>Seleccioná un profesor para ver su ficha y pagos abonados.</p>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid #333', paddingBottom: '15px' }}>
                <div>
                  <h3 style={{ color: '#00e5ff', margin: 0 }}>{profActual.nombre}</h3>
                  <p style={{ color: '#aaa', fontSize: '13px', margin: '4px 0' }}>{profActual.disciplina || 'Sin disciplina especificada'}</p>
                  <p style={{ color: '#ccc', fontSize: '12px', margin: '2px 0' }}>
                    <Phone size={12} /> {profActual.telefono || 'Sin teléfono'}
                  </p>
                  <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={pillStyle}>Tarifa actual: {describirModalidad(profActual)}</span>
                    {Array.isArray(profActual.clases) && profActual.clases.length > 0 && (
                      <span style={{ ...pillStyle, backgroundColor: '#222', color: '#00e5ff', border: '1px solid #00e5ff' }}>
                        Clases: {profActual.clases.join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button onClick={() => abrirModalEditar(profActual)} style={btnSecondary}>
                    <Edit size={15} /> Editar Valor / Datos
                  </button>
                  <button onClick={() => enviarLiquidacionWsp(profActual, pagosDeProfActual)} style={btnWsp}>
                    <Send size={15} /> Resumen Wsp
                  </button>
                  <button onClick={() => setModalPago(true)} style={btnPrimary}>
                    <DollarSign size={16} /> Registrar Pago
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '18px', marginBottom: '12px' }}>
                <h4 style={{ color: '#fff', margin: 0 }}>Historial de Pagos Abonados ({pagosDeProfActual.length})</h4>
                <div style={{ fontSize: '14px', color: '#00e5ff' }}>
                  Total abonado: <strong>${totalAbonadoProf.toLocaleString()}</strong>
                </div>
              </div>

              {pagosDeProfActual.length === 0 ? (
                <p style={{ color: '#888', fontSize: '13px' }}>Todavía no registraste pagos para {profActual.nombre}.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #ff0055', color: '#ff0055', textAlign: 'left' }}>
                      <th style={{ padding: '8px' }}>Fecha</th>
                      <th style={{ padding: '8px' }}>Mes</th>
                      <th style={{ padding: '8px' }}>Importe</th>
                      <th style={{ padding: '8px' }}>Forma de Pago</th>
                      <th style={{ padding: '8px' }}>Notas</th>
                      <th style={{ padding: '8px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagosDeProfActual.map(pg => (
                      <tr key={pg.id} style={{ borderBottom: '1px solid #2a2a2a' }}>
                        <td style={{ padding: '8px' }}>{pg.fecha ? pg.fecha.split('-').reverse().join('/') : '-'}</td>
                        <td style={{ padding: '8px' }}>{pg.periodo || '-'}</td>
                        <td style={{ padding: '8px', color: '#00e5ff', fontWeight: 'bold' }}>${Number(pg.importe || 0).toLocaleString()}</td>
                        <td style={{ padding: '8px' }}>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '10px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            backgroundColor: pg.metodo === 'EFECTIVO' ? '#00332c' : '#112233',
                            color: pg.metodo === 'EFECTIVO' ? '#00e5ff' : '#aa88ff'
                          }}>
                            {pg.metodo === 'EFECTIVO' ? 'Efectivo' : 'Transferencia'}
                          </span>
                        </td>
                        <td style={{ padding: '8px', color: '#aaa' }}>{pg.notas || '-'}</td>
                        <td style={{ padding: '8px', textAlign: 'right' }}>
                          <button onClick={() => eliminarPago(pg.id)} style={btnIconDelete} title="Eliminar pago"><Trash2 size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Crear / Editar Profesor */}
      {modalProf && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <h3 style={{ color: '#ff0055', marginTop: 0 }}>{editandoId ? 'Editar Profesor / Actualizar Tarifa' : 'Cargar Nuevo Profesor'}</h3>
            <form onSubmit={guardarProfesor}>
              <label style={labelStyle}>Nombre y Apellido:</label>
              <input type="text" required style={inputStyle} value={formProf.nombre} onChange={e => setFormProf({ ...formProf, nombre: e.target.value })} />

              <label style={labelStyle}>Disciplina / Estilo:</label>
              <input type="text" style={inputStyle} value={formProf.disciplina} onChange={e => setFormProf({ ...formProf, disciplina: e.target.value })} placeholder="Ej: Jazz, Clásico, Urban" />

              <label style={labelStyle}>Teléfono / WhatsApp:</label>
              <input type="text" style={inputStyle} value={formProf.telefono} onChange={e => setFormProf({ ...formProf, telefono: e.target.value })} />

              <label style={labelStyle}>Modalidad de Cobro:</label>
              <select style={inputStyle} value={formProf.modalidadCobro} onChange={e => setFormProf({ ...formProf, modalidadCobro: e.target.value })}>
                <option value="VALOR_HORA">Valor por Hora ($)</option>
                <option value="PORCENTAJE">Porcentaje (%)</option>
                <option value="MONTO_FIJO">Monto Fijo Mensual ($)</option>
              </select>

              {formProf.modalidadCobro === 'VALOR_HORA' && (
                <div>
                  <label style={labelStyle}>Valor Hora Actual ($):</label>
                  <input type="number" style={inputStyle} value={formProf.valorHora} onChange={e => setFormProf({ ...formProf, valorHora: e.target.value })} />
                </div>
              )}

              {formProf.modalidadCobro === 'PORCENTAJE' && (
                <div>
                  <label style={labelStyle}>Porcentaje Actual (%):</label>
                  <input type="number" style={inputStyle} value={formProf.porcentaje} onChange={e => setFormProf({ ...formProf, porcentaje: e.target.value })} />
                </div>
              )}

              {formProf.modalidadCobro === 'MONTO_FIJO' && (
                <div>
                  <label style={labelStyle}>Monto Fijo ($):</label>
                  <input type="number" style={inputStyle} value={formProf.montoFijo} onChange={e => setFormProf({ ...formProf, montoFijo: e.target.value })} />
                </div>
              )}

              {clasesCatalogo.length > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <label style={labelStyle}>Clases que dicta:</label>
                  <div style={{ maxHeight: '110px', overflowY: 'auto', backgroundColor: '#222', padding: '8px', borderRadius: '6px', border: '1px solid #333' }}>
                    {clasesCatalogo.map(c => (
                      <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', marginBottom: '5px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={formProf.clases.includes(c.nombre)}
                          onChange={() => toggleClaseProf(c.nombre)}
                        />
                        {c.nombre}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button type="button" onClick={() => setModalProf(false)} style={btnCancel}>Cancelar</button>
                <button type="submit" style={btnPrimary}>Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Registrar Pago a Profesor */}
      {modalPago && profActual && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <h3 style={{ color: '#00e5ff', marginTop: 0 }}>Registrar Pago a {profActual.nombre}</h3>
            <form onSubmit={guardarPago}>
              <label style={labelStyle}>Fecha de Pago:</label>
              <input type="date" required style={inputStyle} value={formPago.fecha} onChange={e => setFormPago({ ...formPago, fecha: e.target.value })} />

              <label style={labelStyle}>Mes / Período liquidado:</label>
              <input type="month" required style={inputStyle} value={formPago.periodo} onChange={e => setFormPago({ ...formPago, periodo: e.target.value })} />

              <label style={labelStyle}>Importe Abonado ($):</label>
              <input type="number" required style={inputStyle} value={formPago.importe} onChange={e => setFormPago({ ...formPago, importe: e.target.value })} placeholder="Ej: 70000" />

              <label style={labelStyle}>Forma de Pago:</label>
              <select style={inputStyle} value={formPago.metodo} onChange={e => setFormPago({ ...formPago, metodo: e.target.value })}>
                <option value="EFECTIVO">Efectivo</option>
                <option value="TRANSFERENCIA">Transferencia</option>
              </select>

              <label style={labelStyle}>Notas / Detalle (opcional):</label>
              <input type="text" style={inputStyle} value={formPago.notas} onChange={e => setFormPago({ ...formPago, notas: e.target.value })} placeholder="Ej: Pago total Noviembre, adelanto..." />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button type="button" onClick={() => setModalPago(false)} style={btnCancel}>Cancelar</button>
                <button type="submit" style={btnPrimary}>Guardar Pago</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const cardStyle = { backgroundColor: '#181818', padding: '20px', borderRadius: '10px', border: '1px solid #222' };
const btnPrimary = { backgroundColor: '#ff0055', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' };
const btnSecondary = { backgroundColor: '#333', color: '#fff', border: '1px solid #555', padding: '9px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' };
const btnWsp = { backgroundColor: '#25D366', color: '#fff', border: 'none', padding: '9px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' };
const btnIcon = { backgroundColor: '#333', color: '#fff', border: 'none', padding: '6px', borderRadius: '4px', cursor: 'pointer' };
const btnIconDelete = { backgroundColor: '#cc0033', color: '#fff', border: 'none', padding: '6px', borderRadius: '4px', cursor: 'pointer' };
const inputStyle = { width: '100%', padding: '9px', marginBottom: '10px', borderRadius: '6px', border: '1px solid #333', backgroundColor: '#222', color: '#fff', boxSizing: 'border-box', fontSize: '13px' };
const labelStyle = { fontSize: '11px', color: '#ff0055', display: 'block', marginBottom: '2px' };
const pillStyle = { backgroundColor: '#ff0055', color: '#fff', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' };
const modalOverlay = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.9)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 };
const modalContent = { backgroundColor: '#181818', padding: '25px', borderRadius: '12px', width: '460px', maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #ff0055' };
const btnCancel = { backgroundColor: '#333', color: '#fff', border: 'none', padding: '10px 15px', borderRadius: '6px', cursor: 'pointer' };
