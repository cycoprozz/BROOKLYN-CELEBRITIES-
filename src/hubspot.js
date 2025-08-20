import axios from 'axios';
const HS = 'https://api.hubapi.com';

export async function hubspotHealth(){
  if(!process.env.HUBSPOT_PRIVATE_APP_TOKEN) return true;
  const headers = { Authorization: `Bearer ${process.env.HUBSPOT_PRIVATE_APP_TOKEN}` };
  const r = await axios.get(`${HS}/crm/v3/properties/deals`, { headers, params:{ limit:1 } });
  return r.status===200;
}

export async function hubspotUpsertContactDeal({ email, total, orderId, line_items }){
  if(!process.env.HUBSPOT_PRIVATE_APP_TOKEN) return;
  const headers = { Authorization: `Bearer ${process.env.HUBSPOT_PRIVATE_APP_TOKEN}`, 'Content-Type':'application/json' };

  // Upsert contact
  try{
    await axios.post(`${HS}/crm/v3/objects/contacts`, { properties: { email } }, { headers });
  } catch(err){
    if(!(err.response && err.response.status===409)) throw err;
  }

  // Create a Deal (tweak pipeline/stage as needed)
  const deal = await axios.post(`${HS}/crm/v3/objects/deals`, {
    properties: {
      dealname: `Order ${orderId}`,
      amount: String(total || 0),
      dealstage: 'appointmentscheduled',
      pipeline: 'default'
    }
  }, { headers });

  return deal.data;
}
