import React, { useState } from 'react';
import { investmentOptions, startOptions, monetary, paymentOptions } from './planning.js';

export function PlanSummary({ investment, start, payment }) {
  return (
    <>
      {investment && (
        <p>
          Inversión ·{' '}
          {[investmentOptions[investment.kind], investment.currency, investment.amount]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {start && <p>Inicio estimado · {start.detail || startOptions[start.kind]}</p>}
      {payment && <p>Preferencia de pago · {paymentOptions[payment]}</p>}
    </>
  );
}

export default function Planning({ plan, change }) {
  const { investment, start, payment } = plan;
  const [editPayment,setEditPayment]=useState(!payment);
  const [editInvestment, setEditInvestment] = useState(!investment);
  const [editStart, setEditStart] = useState(!start);
  const amounts = monetary(investment?.kind);
  return (
    <section aria-label="Planificación opcional" className="dx-planning">
      <strong>
        Planificación <small>Opcional</small>
      </strong>
      <small>Podés dejar estos datos en blanco. Solo orientan al equipo y no modifican el precio.</small>
      {editInvestment ? (
        <>
          <label>
            Inversión estimada
            <select
              value={investment?.kind || ''}
              onChange={(e) => {
                const kind = e.target.value;
                change(
                  'investment',
                  kind ? { ...(monetary(kind) && amounts ? investment : {}), kind } : null,
                );
              }}
            >
              <option value="">Sin indicar</option>
              {Object.entries(investmentOptions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {amounts && (
            <div className="dx-money">
              <label>
                Moneda
                <select
                  value={investment.currency || ''}
                  onChange={(e) => change('investment', { ...investment, currency: e.target.value })}
                >
                  <option value="">Elegir</option>
                  <option value="ARS">ARS · Pesos</option>
                  <option value="USD">USD · Dólares</option>
                </select>
              </label>
              <label>
                {investment.kind === 'range' ? 'Rango' : 'Monto'}
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={60}
                  placeholder={investment.kind === 'range' ? 'Desde … hasta …' : 'Importe opcional'}
                  value={investment.amount || ''}
                  onChange={(e) => change('investment', { ...investment, amount: e.target.value })}
                />
              </label>
            </div>
          )}
        </>
      ) : (
        <button className="dx-link" type="button" onClick={() => setEditInvestment(true)}>
          Editar inversión
        </button>
      )}
      {editStart ? (
        <>
          <label>
            Inicio estimado de obra
            <select
              value={start?.kind || ''}
              onChange={(e) => change('start', e.target.value ? { kind: e.target.value } : null)}
            >
              <option value="">Sin indicar</option>
              {Object.entries(startOptions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {start?.kind === 'specific' && (
            <label>
              Fecha o plazo aproximado
              <input
                type="text"
                maxLength={80}
                placeholder="Ej. a fines de marzo"
                value={start.detail || ''}
                onChange={(e) => change('start', { ...start, detail: e.target.value })}
              />
            </label>
          )}
        </>
      ) : (
        <button className="dx-link" type="button" onClick={() => setEditStart(true)}>
          Editar inicio de obra
        </button>
      )}
      {editPayment ? <label>¿Cómo te gustaría pagar tu proyecto? <small>Opcional</small>
        <select value={payment || ''} onChange={e=>change('payment',e.target.value || null)}>
          <option value="">Sin indicar</option>
          {Object.entries(paymentOptions).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
        <small>Es solo una preferencia. El equipo revisará las alternativas disponibles.</small>
      </label> : <button type="button" className="dx-link" onClick={()=>setEditPayment(true)}>Editar forma de pago</button>}
    </section>
  );
}
