import React, { useState, useEffect } from 'react';
import { db } from '../config/firebase';
import { collection, getDocs, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { enviarWspFichaSalud, enviarWspCumple } from '../utils/whatsapp';
import { UserPlus, MessageCircle, Search, Gift, MapPin, Edit, Trash2, CheckCircle2, XCircle, Plus } from 'lucide-react';

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function Alumnos() {
  const [alumnos, setAlumnos] = useState([]);
  const [clasesCatalogo, setClasesCatalogo] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);

  // Array de objetos: { claseId, claseNombre, dias: ['Lun', 'Mié'] }
  const [inscripciones, setInscripciones] = useState([]);

  const estadoInicialForm = {
    nombre: '',
    apellido: '',
    dni: '',
    telefono: '',
    email: '',
    direccion: '',
    entreCalles: '',
    certificadoMedico: false,
    contactoExtra1Tel: '',
    contactoExtra1Rel: '',
    contactoExtra2Tel: '',
    contactoExtra2Rel: '',
    fechaNacimiento: '',
    fechaAlta: new Date().toISOString().split('T')[0],
    fechaBaja: '',
    observacionesMedicas: '',
    estado: 'ACTIVO'
  };

  const [formAlumno, setFormAlumno] = useState(estadoInicialForm);

  useEffect(() => {
    cargarTodo();
  }, []);

  const cargarTodo = async () => {
    try {
      const [qAlumnos, qClases] = await Promise.all([
        getDocs(collection(db, 'alumnos')),
        getDocs(collection(db, 'clases'))
      ]);
      setAlumnos(qAlumnos.docs.map(d => ({ id: d.id, ...d.data() })));
      setClasesCatalogo(qClases.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error("Error al cargar datos:", error);
    }
  };

  const abrirModalNuevo = () => {
    setFormAlumno(estadoInicialForm);
    setInscripciones([]);
    setEditandoId(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (alumno) => {
    setEditandoId(alumno.id);
    setFormAlumno({
      ...estadoInicialForm,
      ...alumno
    });

    // Compatibilidad con registros viejos que tenían solo array de strings `clases`
    if (Array.isArray(alumno.inscripciones) && alumno.inscripciones.length > 0) {
      setInscripciones(alumno.inscripciones);
    } else if (Array.isArray(alumno.clases) && alumno.clases.length > 0) {
      setInscripciones(alumno.clases.map(nombre => {
        const match = clasesCatalogo.find(c => c.nombre === nombre);
        return {
          claseId: match ? match.id : '',
          claseNombre: nombre,
          dias: match && Array.isArray(match.dias) ? match.dias : []
        };
      }));
    } else {
      setInscripciones([]);
    }
    setModalAbierto(true);
  };

  const toggleClaseInscripcion = (claseObj) => {
    const existe = inscripciones.find(i => i.claseNombre === claseObj.nombre);
    if (existe) {
      setInscripciones(inscripciones.filter(i => i.claseNombre !== claseObj.nombre));
    } else {
      const diasDefault = Array.isArray(claseObj.dias) && claseObj.dias.length > 0 ? [...claseObj.dias] : [];
      setInscripciones([
        ...inscripciones,
        { claseId: claseObj.id, claseNombre: claseObj.nombre, dias: diasDefault }
      ]);
    }
  };

  const toggleDiaInscripcion = (claseNombre, dia) => {
    setInscripciones(inscripciones.map(i => {
      if (i.claseNombre !== claseNombre) return i;
      const tieneDia = i.dias.includes(dia);
      return {
        ...i,
        dias: tieneDia ? i.dias.filter(d => d !== dia) : [...i.dias, dia]
      };
    }));
  };

  const guardarAlumno = async (e) => {
    e.preventDefault();
    try {
      const datosAguardar = {
        ...formAlumno,
        inscripciones,
        // Mantenemos `clases` como array simple de nombres por compatibilidad con Cobros/Muestra
        clases: inscripciones.map(i => i.claseNombre)
      };

      if (editandoId) {
        await updateDoc(doc(db, 'alumnos', editandoId), datosAguardar);
      } else {
        await addDoc(collection(db, 'alumnos'), datosAguardar);
        if (formAlumno.telefono) {
          enviarWspFichaSalud(formAlumno.nombre, formAlumno.telefono, formAlumno.dni);
        }
      }
      setModalAbierto(false);
      cargarTodo();
    } catch (error) {
      console.error("Error al guardar alumno:", error);
      alert("Error al guardar: " + error.message);
    }
  };

  const eliminarAlumno = async (id, nombre) => {
    if (window.confirm(`¿Seguro que querés borrar a ${nombre}?`)) {
      try {
        await deleteDoc(doc(db, 'alumnos', id));
        cargarTodo();
      } catch (error) {
        console.error("Error al eliminar:", error);
      }
    }
  };

  const formatearFecha = (fechaStr) => {
    if (!fechaStr) return '-';
    const parts = fechaStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return fechaStr;
  };

  const alumnosFiltrados = alumnos.filter(a =>
    `${a.nombre} ${a.apellido} ${a.dni}`.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0, color: '#ffffff' }}>Gestión de Alumnos & Fichas</h2>
          <p style={{ margin: '4px 0 0 0', color: '#888888', fontSize: '13px' }}>
            Datos completos, certificado médico, contactos y asignación de clases por día.
          </p>
        </div>
        <button onClick={abrirModalNuevo} style={btnPrimary}>
          <UserPlus size={18} /> Registrar Nuevo Alumno
        </button>
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', backgroundColor: '#1a1a1a', padding: '12px 18px', borderRadius: '8px', border: '1px solid #333' }}>
        <Search size={18} style={{ marginRight: '12px', color: '#ff0055' }} />
        <input
          type="text"
          placeholder="Buscar por Nombre, Apellido o DNI..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          style={{ border: 'none', background: 'transparent', outline: 'none', color: '#fff', width: '100%', fontSize: '14px' }}
        />
      </div>

      <table style={tableStyle}>
        <thead>
          <tr style={{ borderBottom: '2px solid #ff0055', backgroundColor: '#181818', color: '#ffffff' }}>
            <th style={thStyle}>Alumno / Dirección</th>
            <th style={thStyle}>DNI</th>
            <th style={thStyle}>Cert. Médico</th>
            <th style={thStyle}>Clases y Días</th>
            <th style={thStyle}>F. Alta / Baja</th>
            <th style={thStyle}>Estado</th>
            <th style={thStyle}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {alumnosFiltrados.length === 0 ? (
            <tr><td colSpan="7" style={{ padding: '20px', textAlign: 'center', color: '#888' }}>No se encontraron alumnos.</td></tr>
          ) : (
            alumnosFiltrados.map((a) => {
              const insc = Array.isArray(a.inscripciones) && a.inscripciones.length > 0
                ? a.inscripciones
                : (Array.isArray(a.clases) ? a.clases.map(c => ({ claseNombre: c, dias: [] })) : []);
              return (
                <tr key={a.id} style={{ borderBottom: '1px solid #222' }}>
                  <td style={tdStyle}>
                    <strong>{a.nombre} {a.apellido}</strong>
                    <div style={{ fontSize: '11px', color: '#888' }}>
                      <MapPin size={10} /> {a.direccion || 'Sin domicilio'}
                      {a.entreCalles ? ` (e/ ${a.entreCalles})` : ''}
                    </div>
                  </td>
                  <td style={{ ...tdStyle, fontWeight: 'bold', color: '#ff0055' }}>{a.dni}</td>
                  <td style={tdStyle}>
                    {a.certificadoMedico ? (
                      <span style={{ color: '#00e5ff', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                        <CheckCircle2 size={14} /> Sí
                      </span>
                    ) : (
                      <span style={{ color: '#ff3366', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                        <XCircle size={14} /> No
                      </span>
                    )}
                  </td>
                  <td style={tdStyle}>
                    {insc.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        {insc.map((i, idx) => (
                          <span key={idx} style={{ color: '#00e5ff', fontSize: '12px' }}>
                            {i.claseNombre}
                            {i.dias && i.dias.length > 0 ? ` (${i.dias.join(', ')})` : ''}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span style={{ color: '#ff3366', fontSize: '12px' }}>Sin clase asignada</span>
                    )}
                  </td>
                  <td style={tdStyle}>
                    <div>Alta: {formatearFecha(a.fechaAlta)}</div>
                    {a.fechaBaja && <div style={{ color: '#ff3366', fontSize: '11px' }}>Baja: {formatearFecha(a.fechaBaja)}</div>}
                  </td>
                  <td style={tdStyle}>
                    <span style={badgeStyle(a.estado)}>{a.estado}</span>
                  </td>
                  <td style={{ ...tdStyle, display: 'flex', gap: '6px' }}>
                    <button onClick={() => abrirModalEditar(a)} title="Editar / Asignar Clases" style={btnEdit}><Edit size={15} /></button>
                    <button onClick={() => enviarWspFichaSalud(a.nombre, a.telefono, a.dni)} title="Enviar Ficha" style={btnWsp}><MessageCircle size={15} /></button>
                    <button onClick={() => enviarWspCumple(a.nombre, a.telefono)} title="Feliz Cumple" style={btnCumple}><Gift size={15} /></button>
                    <button onClick={() => eliminarAlumno(a.id, a.nombre)} title="Eliminar" style={btnDelete}><Trash2 size={15} /></button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {modalAbierto && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <h3 style={{ color: '#ff0055', marginTop: 0 }}>{editandoId ? 'Modificar Alumno' : 'Registrar Nuevo Alumno'}</h3>
            <form onSubmit={guardarAlumno}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Nombre:</label>
                  <input type="text" required style={inputStyle} value={formAlumno.nombre} onChange={e => setFormAlumno({ ...formAlumno, nombre: e.target.value })} />
                </div>
                <div>
                  <label style={labelStyle}>Apellido:</label>
                  <input type="text" required style={inputStyle} value={formAlumno.apellido} onChange={e => setFormAlumno({ ...formAlumno, apellido: e.target.value })} />
                </div>
                <div>
                  <label style={labelStyle}>DNI (Único):</label>
                  <input type="text" required style={inputStyle} value={formAlumno.dni} onChange={e => setFormAlumno({ ...formAlumno, dni: e.target.value })} />
                </div>
                <div>
                  <label style={labelStyle}>WhatsApp Principal:</label>
                  <input type="text" required style={inputStyle} value={formAlumno.telefono} onChange={e => setFormAlumno({ ...formAlumno, telefono: e.target.value })} />
                </div>
                <div>
                  <label style={labelStyle}>Domicilio:</label>
                  <input type="text" style={inputStyle} value={formAlumno.direccion} onChange={e => setFormAlumno({ ...formAlumno, direccion: e.target.value })} placeholder="Calle y altura" />
                </div>
                <div>
                  <label style={labelStyle}>Entre calles:</label>
                  <input type="text" style={inputStyle} value={formAlumno.entreCalles} onChange={e => setFormAlumno({ ...formAlumno, entreCalles: e.target.value })} placeholder="Ej: Av. Perón y..." />
                </div>
                <div>
                  <label style={labelStyle}>Tel. Contacto Extra 1:</label>
                  <input type="text" style={inputStyle} value={formAlumno.contactoExtra1Tel} onChange={e => setFormAlumno({ ...formAlumno, contactoExtra1Tel: e.target.value })} placeholder="Número" />
                </div>
                <div>
                  <label style={labelStyle}>Quién es (Contacto 1):</label>
                  <input type="text" style={inputStyle} value={formAlumno.contactoExtra1Rel} onChange={e => setFormAlumno({ ...formAlumno, contactoExtra1Rel: e.target.value })} placeholder="Ej: Abuela, Papá" />
                </div>
                <div>
                  <label style={labelStyle}>Tel. Contacto Extra 2:</label>
                  <input type="text" style={inputStyle} value={formAlumno.contactoExtra2Tel} onChange={e => setFormAlumno({ ...formAlumno, contactoExtra2Tel: e.target.value })} placeholder="Número" />
                </div>
                <div>
                  <label style={labelStyle}>Quién es (Contacto 2):</label>
                  <input type="text" style={inputStyle} value={formAlumno.contactoExtra2Rel} onChange={e => setFormAlumno({ ...formAlumno, contactoExtra2Rel: e.target.value })} placeholder="Ej: Tía, Tutor" />
                </div>
                <div>
                  <label style={labelStyle}>Fecha de Nacimiento:</label>
                  <input type="date" style={inputStyle} value={formAlumno.fechaNacimiento} onChange={e => setFormAlumno({ ...formAlumno, fechaNacimiento: e.target.value })} />
                </div>
                <div>
                  <label style={labelStyle}>Estado:</label>
                  <select style={inputStyle} value={formAlumno.estado} onChange={e => setFormAlumno({ ...formAlumno, estado: e.target.value })}>
                    <option value="ACTIVO">ACTIVO</option>
                    <option value="EN_DEUDA">EN DEUDA</option>
                    <option value="INACTIVO">INACTIVO / BAJA</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Fecha de Alta:</label>
                  <input type="date" style={inputStyle} value={formAlumno.fechaAlta} onChange={e => setFormAlumno({ ...formAlumno, fechaAlta: e.target.value })} />
                </div>
                <div>
                  <label style={labelStyle}>Fecha de Baja (si aplica):</label>
                  <input type="date" style={inputStyle} value={formAlumno.fechaBaja} onChange={e => setFormAlumno({ ...formAlumno, fechaBaja: e.target.value })} />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px', padding: '10px', backgroundColor: '#222', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(formAlumno.certificadoMedico)}
                  onChange={e => setFormAlumno({ ...formAlumno, certificadoMedico: e.target.checked })}
                />
                <span>Trajo <strong>Certificado Médico / Apto Físico</strong></span>
              </label>

              <h4 style={{ color: '#00e5ff', marginBottom: '8px', marginTop: '16px' }}>
                Asignar Clases y Días Específicos (Podés elegir más de una)
              </h4>
              <div style={{ maxHeight: '200px', overflowY: 'auto', backgroundColor: '#222', padding: '10px', borderRadius: '6px', marginBottom: '12px', border: '1px solid #333' }}>
                {clasesCatalogo.length === 0 ? (
                  <p style={{ color: '#888', fontSize: '12px', margin: 0 }}>Todavía no creaste clases en el módulo "Clases & Asistencias". Crealas primero para asignarlas acá.</p>
                ) : (
                  clasesCatalogo.map((c) => {
                    const inscActual = inscripciones.find(i => i.claseNombre === c.nombre);
                    const diasDisponibles = Array.isArray(c.dias) && c.dias.length > 0 ? c.dias : DIAS_SEMANA;
                    return (
                      <div key={c.id} style={{ padding: '8px', borderBottom: '1px solid #333' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#fff', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(inscActual)}
                            onChange={() => toggleClaseInscripcion(c)}
                          />
                          <strong>{c.nombre}</strong>
                          <span style={{ color: '#aaa', fontSize: '11px' }}>({c.diasHorarios || 'Sin horario'})</span>
                        </label>
                        {inscActual && (
                          <div style={{ marginLeft: '24px', marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                            <span style={{ fontSize: '11px', color: '#ff0055' }}>Días que viene:</span>
                            {diasDisponibles.map(dia => (
                              <label key={dia} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', backgroundColor: inscActual.dias.includes(dia) ? '#ff0055' : '#333', color: '#fff', padding: '3px 8px', borderRadius: '12px', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={inscActual.dias.includes(dia)}
                                  onChange={() => toggleDiaInscripcion(c.nombre, dia)}
                                  style={{ display: 'none' }}
                                />
                                {dia}
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div>
                <label style={labelStyle}>Observaciones Médicas / Notas:</label>
                <textarea style={{ ...inputStyle, height: '50px' }} value={formAlumno.observacionesMedicas} onChange={e => setFormAlumno({ ...formAlumno, observacionesMedicas: e.target.value })} placeholder="Alergias, lesiones o aclaraciones..." />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button type="button" onClick={() => setModalAbierto(false)} style={btnCancel}>Cancelar</button>
                <button type="submit" style={btnPrimary}>{editandoId ? 'Guardar Cambios' : 'Guardar Alumno'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const btnPrimary = { backgroundColor: '#ff0055', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' };
const btnEdit = { backgroundColor: '#333', color: '#fff', border: 'none', padding: '7px', borderRadius: '6px', cursor: 'pointer' };
const btnDelete = { backgroundColor: '#cc0033', color: '#fff', border: 'none', padding: '7px', borderRadius: '6px', cursor: 'pointer' };
const btnWsp = { backgroundColor: '#25D366', color: '#fff', border: 'none', padding: '7px', borderRadius: '6px', cursor: 'pointer' };
const btnCumple = { backgroundColor: '#ff0055', color: '#fff', border: 'none', padding: '7px', borderRadius: '6px', cursor: 'pointer' };
const tableStyle = { width: '100%', borderCollapse: 'collapse', textAlign: 'left', backgroundColor: '#181818', borderRadius: '10px', overflow: 'hidden' };
const thStyle = { padding: '12px 10px', fontSize: '12px' };
const tdStyle = { padding: '12px 10px', fontSize: '12px' };
const inputStyle = { width: '100%', padding: '9px', borderRadius: '6px', border: '1px solid #333', backgroundColor: '#222', color: '#fff', boxSizing: 'border-box', fontSize: '13px' };
const labelStyle = { fontSize: '11px', color: '#ff0055', display: 'block', marginBottom: '2px' };
const modalOverlay = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.9)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 };
const modalContent = { backgroundColor: '#181818', padding: '26px', borderRadius: '12px', width: '620px', maxWidth: '95vw', maxHeight: '92vh', overflowY: 'auto', border: '1px solid #ff0055' };
const btnCancel = { backgroundColor: '#333', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: '6px', cursor: 'pointer' };
const badgeStyle = (st) => ({ padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 'bold', backgroundColor: st === 'ACTIVO' ? '#00e5ff' : '#ff3366', color: '#000' });
