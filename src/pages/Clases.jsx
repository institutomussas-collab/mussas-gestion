import React, { useState, useEffect } from 'react';
import { db } from '../config/firebase';
import { collection, getDocs, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { Plus, Edit, Trash2, Clock, Download, TrendingUp } from 'lucide-react';

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const NOMBRES_MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export default function Clases() {
  const [clases, setClases] = useState([]);
  const [profesores, setProfesores] = useState([]);
  const [alumnos, setAlumnos] = useState([]);
  const [claseSelId, setClaseSelId] = useState('');
  const [fechaCorte, setFechaCorte] = useState(new Date().toISOString().split('T')[0]);
  const [anioEvolucion, setAnioEvolucion] = useState(new Date().getFullYear());
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);

  const formInicial = { nombre: '', dias: [], diasHorarios: '', profesor: '' };
  const [formClase, setFormClase] = useState(formInicial);

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    try {
      const [qClases, qProf, qAlum] = await Promise.all([
        getDocs(collection(db, 'clases')),
        getDocs(collection(db, 'profesores')),
        getDocs(collection(db, 'alumnos'))
      ]);
      const listaC = qClases.docs.map(d => ({ id: d.id, ...d.data() }));
      setClases(listaC);
      if (listaC.length > 0 && !claseSelId) setClaseSelId(listaC[0].id);

      setProfesores(qProf.docs.map(d => ({ id: d.id, ...d.data() })));
      setAlumnos(qAlum.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error('Error al cargar clases:', error);
    }
  };

  const abrirModalNuevo = () => {
    setFormClase(formInicial);
    setEditandoId(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (c) => {
    setEditandoId(c.id);
    setFormClase({
      nombre: c.nombre || '',
      dias: Array.isArray(c.dias) ? c.dias : [],
      diasHorarios: c.diasHorarios || '',
      profesor: c.profesor || ''
    });
    setModalAbierto(true);
  };

  const toggleDiaClase = (dia) => {
    const tiene = formClase.dias.includes(dia);
    setFormClase({
      ...formClase,
      dias: tiene ? formClase.dias.filter(d => d !== dia) : [...formClase.dias, dia]
    });
  };

  const guardarClase = async (e) => {
    e.preventDefault();
    try {
      if (editandoId) {
        await updateDoc(doc(db, 'clases', editandoId), formClase);
      } else {
        await addDoc(collection(db, 'clases'), formClase);
      }
      setModalAbierto(false);
      cargarDatos();
    } catch (error) {
      alert('Error al guardar: ' + error.message);
    }
  };

  const eliminarClase = async (id, nombre) => {
    if (window.confirm(`¿Seguro que querés borrar la clase ${nombre}?`)) {
      try {
        await deleteDoc(doc(db, 'clases', id));
        cargarDatos();
      } catch (error) {
        console.error('Error al eliminar clase:', error);
      }
    }
  };

  const objClaseSel = clases.find(c => c.id === claseSelId);

  const obtenerAlumnasActivasEnFecha = (claseObj, fechaRef) => {
    if (!claseObj) return [];
    return alumnos.filter(a => {
      const insc = Array.isArray(a.inscripciones)
        ? a.inscripciones.find(i => i.claseNombre === claseObj.nombre)
        : null;
      const enListaSimple = Array.isArray(a.clases) && a.clases.includes(claseObj.nombre);
      if (!insc && !enListaSimple) return false;

      if (a.fechaAlta && a.fechaAlta > fechaRef) return false;
      if (a.fechaBaja && a.fechaBaja <= fechaRef) return false;
      if (!a.fechaBaja && a.estado === 'INACTIVO') return false;
      return true;
    }).map(a => {
      const insc = Array.isArray(a.inscripciones)
        ? a.inscripciones.find(i => i.claseNombre === claseObj.nombre)
        : null;
      return {
        ...a,
        diasCursada: insc && Array.isArray(insc.dias) ? insc.dias.join(' - ') : 'Todos los días'
      };
    });
  };

  const alumnasActivas = obtenerAlumnasActivasEnFecha(objClaseSel, fechaCorte);

  // Evolución mensual al cierre de cada mes del año seleccionado
  const evolucionMensual = NOMBRES_MESES.map((mesLabel, idx) => {
    const ultimoDia = new Date(anioEvolucion, idx + 1, 0).getDate();
    const mesStr = String(idx + 1).padStart(2, '0');
    const fechaFinMes = `${anioEvolucion}-${mesStr}-${String(ultimoDia).padStart(2, '0')}`;
    const cantidad = objClaseSel ? obtenerAlumnasActivasEnFecha(objClaseSel, fechaFinMes).length : 0;
    return { mes: mesLabel, cantidad, fechaFinMes };
  });

  const maxEvolucion = Math.max(...evolucionMensual.map(e => e.cantidad), 1);

  const descargarListaCSV = () => {
    if (!objClaseSel) return;
    const headers = ['DNI', 'Apellido', 'Nombre', 'Dias que viene', 'Telefono', 'Certificado Medico', 'Fecha Alta'];
    const rows = alumnasActivas.map(a => [
      a.dni || '',
      a.apellido || '',
      a.nombre || '',
      a.diasCursada,
      a.telefono || '',
      a.certificadoMedico ? 'SI' : 'NO',
      a.fechaAlta || ''
    ]);
    const csvContent = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))
      .join('\n');

    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Alumnas_${objClaseSel.nombre.replace(/\s+/g, '_')}_al_${fechaCorte}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0, color: '#ffffff' }}>Gestión de Clases & Horarios</h2>
          <p style={{ margin: '4px 0 0 0', color: '#888888', fontSize: '13px' }}>
            Creá comisiones, descargá listas por fecha y mirá la evolución de alumnas mes a mes.
          </p>
        </div>
        <button onClick={abrirModalNuevo} style={btnPrimary}><Plus size={18} /> Crear Nueva Clase</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
        <div style={cardStyle}>
          <h3 style={{ color: '#ff0055', marginTop: 0 }}>Comisiones Activas ({clases.length})</h3>
          <div style={{ maxHeight: '580px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {clases.map(c => (
              <div
                key={c.id}
                onClick={() => setClaseSelId(c.id)}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: c.id === claseSelId ? '#ff0055' : '#222222',
                  border: '1px solid #333',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <strong style={{ color: '#fff', fontSize: '14px' }}>{c.nombre}</strong>
                  <div style={{ fontSize: '11px', color: '#eee', marginTop: '2px' }}>
                    <Clock size={11} /> {c.diasHorarios || (Array.isArray(c.dias) ? c.dias.join(', ') : '')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button onClick={(e) => { e.stopPropagation(); abrirModalEditar(c); }} style={btnIcon}><Edit size={14} /></button>
                  <button onClick={(e) => { e.stopPropagation(); eliminarClase(c.id, c.nombre); }} style={btnIconDelete}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Evolución Mensual de la Clase Seleccionada */}
          {objClaseSel && (
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h4 style={{ margin: 0, color: '#00e5ff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <TrendingUp size={18} /> Evolución de alumnas activas mes a mes — {objClaseSel.nombre}
                </h4>
                <input
                  type="number"
                  value={anioEvolucion}
                  onChange={e => setAnioEvolucion(Number(e.target.value))}
                  style={{ width: '80px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #444', backgroundColor: '#222', color: '#fff', fontSize: '12px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '6px', alignItems: 'end', height: '110px', paddingTop: '16px' }}>
                {evolucionMensual.map(item => (
                  <div key={item.mes} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '11px', color: '#fff', fontWeight: 'bold', marginBottom: '4px' }}>{item.cantidad}</span>
                    <div
                      title={`${item.mes} ${anioEvolucion}: ${item.cantidad} alumnas`}
                      style={{
                        width: '100%',
                        height: `${Math.max((item.cantidad / maxEvolucion) * 65, item.cantidad > 0 ? 8 : 3)}px`,
                        backgroundColor: item.cantidad > 0 ? '#ff0055' : '#333',
                        borderRadius: '4px 4px 0 0',
                        transition: 'height 0.2s ease'
                      }}
                    />
                    <span style={{ fontSize: '10px', color: '#aaa', marginTop: '4px' }}>{item.mes}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detalle y Descarga de Lista Activa */}
          <div style={cardStyle}>
            {objClaseSel ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid #333', paddingBottom: '14px' }}>
                  <div>
                    <h3 style={{ color: '#00e5ff', margin: 0 }}>{objClaseSel.nombre}</h3>
                    <p style={{ color: '#aaa', fontSize: '13px', margin: '4px 0 0 0' }}>
                      Profe: {objClaseSel.profesor || 'A definir'} • Días: {Array.isArray(objClaseSel.dias) && objClaseSel.dias.length > 0 ? objClaseSel.dias.join(', ') : '-'} • {objClaseSel.diasHorarios}
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <label style={{ fontSize: '10px', color: '#ff0055', display: 'block' }}>Activas al día:</label>
                      <input
                        type="date"
                        value={fechaCorte}
                        onChange={e => setFechaCorte(e.target.value)}
                        style={{ padding: '7px', borderRadius: '6px', border: '1px solid #444', backgroundColor: '#222', color: '#fff', fontSize: '12px' }}
                      />
                    </div>
                    <button onClick={descargarListaCSV} style={{ ...btnPrimary, padding: '8px 14px', fontSize: '12px', marginTop: '12px' }}>
                      <Download size={15} /> Descargar Lista (Excel/CSV)
                    </button>
                  </div>
                </div>

                <h4 style={{ color: '#fff', marginTop: '18px', marginBottom: '10px' }}>
                  Alumnas Activas al {fechaCorte.split('-').reverse().join('/')} ({alumnasActivas.length})
                </h4>

                {alumnasActivas.length === 0 ? (
                  <p style={{ color: '#888', fontSize: '13px' }}>No hay alumnas activas en esta clase para la fecha seleccionada.</p>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #ff0055', color: '#ff0055', textAlign: 'left' }}>
                        <th style={{ padding: '8px' }}>Alumna</th>
                        <th style={{ padding: '8px' }}>DNI</th>
                        <th style={{ padding: '8px' }}>Días que viene</th>
                        <th style={{ padding: '8px' }}>Teléfono</th>
                        <th style={{ padding: '8px' }}>Cert. Méd.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alumnasActivas.map(a => (
                        <tr key={a.id} style={{ borderBottom: '1px solid #2a2a2a' }}>
                          <td style={{ padding: '8px' }}><strong>{a.nombre} {a.apellido}</strong></td>
                          <td style={{ padding: '8px' }}>{a.dni}</td>
                          <td style={{ padding: '8px', color: '#00e5ff' }}>{a.diasCursada}</td>
                          <td style={{ padding: '8px' }}>{a.telefono}</td>
                          <td style={{ padding: '8px' }}>{a.certificadoMedico ? 'Sí' : 'No'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              <p style={{ color: '#888' }}>Seleccioná una clase para ver el detalle.</p>
            )}
          </div>
        </div>
      </div>

      {modalAbierto && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <h3 style={{ color: '#ff0055', marginTop: 0 }}>{editandoId ? 'Modificar Clase' : 'Crear Nueva Clase'}</h3>
            <form onSubmit={guardarClase}>
              <label style={labelStyle}>Nombre de la Clase:</label>
              <input type="text" required style={inputStyle} value={formClase.nombre} onChange={e => setFormClase({ ...formClase, nombre: e.target.value })} placeholder="Ej: Jazz Inf. Avanzado" />

              <label style={labelStyle}>Días que se dicta:</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px', marginTop: '4px' }}>
                {DIAS_SEMANA.map(dia => (
                  <label key={dia} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', backgroundColor: formClase.dias.includes(dia) ? '#ff0055' : '#222', border: '1px solid #444', color: '#fff', padding: '6px 12px', borderRadius: '14px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formClase.dias.includes(dia)}
                      onChange={() => toggleDiaClase(dia)}
                      style={{ display: 'none' }}
                    />
                    {dia}
                  </label>
                ))}
              </div>

              <label style={labelStyle}>Horario (texto libre):</label>
              <input type="text" required style={inputStyle} value={formClase.diasHorarios} onChange={e => setFormClase({ ...formClase, diasHorarios: e.target.value })} placeholder="Ej: 18:30 a 19:30 hs" />

              <label style={labelStyle}>Profesor/a:</label>
              {profesores.length > 0 ? (
                <select style={inputStyle} value={formClase.profesor} onChange={e => setFormClase({ ...formClase, profesor: e.target.value })}>
                  <option value="">-- Sin asignar --</option>
                  {profesores.map(p => (
                    <option key={p.id} value={p.nombre}>{p.nombre}</option>
                  ))}
                </select>
              ) : (
                <input type="text" style={inputStyle} value={formClase.profesor} onChange={e => setFormClase({ ...formClase, profesor: e.target.value })} placeholder="Nombre del profesor/a" />
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '15px' }}>
                <button type="button" onClick={() => setModalAbierto(false)} style={btnCancel}>Cancelar</button>
                <button type="submit" style={btnPrimary}>Guardar Clase</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const cardStyle = { backgroundColor: '#181818', padding: '20px', borderRadius: '10px', border: '1px solid #222' };
const btnPrimary = { backgroundColor: '#ff0055', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' };
const btnIcon = { backgroundColor: '#333', color: '#fff', border: 'none', padding: '6px', borderRadius: '4px', cursor: 'pointer' };
const btnIconDelete = { backgroundColor: '#cc0033', color: '#fff', border: 'none', padding: '6px', borderRadius: '4px', cursor: 'pointer' };
const inputStyle = { width: '100%', padding: '10px', marginBottom: '10px', borderRadius: '6px', border: '1px solid #333', backgroundColor: '#222', color: '#fff', boxSizing: 'border-box' };
const labelStyle = { fontSize: '11px', color: '#ff0055', display: 'block', marginBottom: '2px' };
const modalOverlay = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.9)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 };
const modalContent = { backgroundColor: '#181818', padding: '25px', borderRadius: '12px', width: '460px', border: '1px solid #ff0055' };
const btnCancel = { backgroundColor: '#333', color: '#fff', border: 'none', padding: '10px 15px', borderRadius: '6px', cursor: 'pointer' };
