import React, { useState, useEffect } from 'react';
import { QrCode, Save, Send, ShieldAlert, ArrowUpRight, Smartphone, MessageCircle, Mail } from 'lucide-react';
import { UPIPaymentDetails } from '../types';

interface PaymentDetailsProps {
  paymentDetails: UPIPaymentDetails | null;
  onSavePayment: (details: UPIPaymentDetails) => Promise<void>;
  showLoading: (loading: boolean) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PaymentDetails: React.FC<PaymentDetailsProps> = ({
  paymentDetails,
  onSavePayment,
  showLoading,
  showToast,
}) => {
  const [upiId, setUpiId] = useState('');
  const [upiName, setUpiName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [telegram, setTelegram] = useState('');
  const [email, setEmail] = useState('');
  const [qrCode, setQrCode] = useState<string | undefined>(undefined);

  // Sync state
  useEffect(() => {
    if (paymentDetails) {
      setUpiId(paymentDetails.upiId || '');
      setUpiName(paymentDetails.upiName || '');
      setWhatsapp(paymentDetails.whatsapp || '');
      setTelegram(paymentDetails.telegram || '');
      setEmail(paymentDetails.email || '');
      setQrCode(paymentDetails.qrCode);
    }
  }, [paymentDetails]);

  // QR Compressor from Vanillajs, integrated into beautiful React!
  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    showLoading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const max_size = 400;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > max_size) {
            height *= max_size / width;
            width = max_size;
          }
        } else {
          if (height > max_size) {
            width *= max_size / height;
            height = max_size;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedData = canvas.toDataURL('image/jpeg', 0.7);
          setQrCode(compressedData);
          showToast('Payment QR Code loaded and compressed!', 'success');
        }
        showLoading(false);
      };
      img.onerror = () => {
        showToast('Error loading image', 'error');
        showLoading(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    const detailsObj: UPIPaymentDetails = {
      upiId,
      upiName,
      whatsapp,
      telegram,
      email,
      qrCode
    };

    try {
      await onSavePayment(detailsObj);
    } catch (e) {
      // Toast displayed by parent
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Upload Column */}
      <div className="md:col-span-1 space-y-4">
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 flex flex-col justify-center items-center text-center space-y-4">
          <div className="text-sm font-bold text-neutral-200 self-start flex items-center gap-2">
            <QrCode className="w-4 h-4 text-red-500" />
            <span>Payment QR Scan</span>
          </div>

          <input
            type="file"
            id="qrFile"
            accept="image/*"
            onChange={handleQrUpload}
            className="hidden"
          />

          {qrCode ? (
            <div className="space-y-4 w-full">
              <div className="bg-white p-3 rounded-xl mx-auto inline-block border border-neutral-800 w-48 h-48 flex items-center justify-center">
                <img src={qrCode} alt="Payment QR" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => document.getElementById('qrFile')?.click()}
                  className="flex-1 py-2 text-xs bg-neutral-950 hover:bg-neutral-900 text-neutral-300 font-bold border border-neutral-850 rounded-lg cursor-pointer"
                >
                  Change Code
                </button>
                <button
                  type="button"
                  onClick={() => setQrCode(undefined)}
                  className="py-2 px-3 text-xs bg-red-650/10 text-red-500 hover:bg-red-650/20 rounded-lg cursor-pointer border border-red-500/10"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => document.getElementById('qrFile')?.click()}
              className="w-full aspect-square border-2 border-dashed border-neutral-800 hover:border-red-500/40 rounded-2xl flex flex-col items-center justify-center p-6 text-neutral-500 hover:text-neutral-400 group cursor-pointer transition duration-200"
            >
              <ArrowUpRight className="w-10 h-10 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition mb-3 text-neutral-600" />
              <p className="text-xs font-semibold">Tap to upload QR image</p>
              <p className="text-[10px] text-neutral-600 mt-1 max-w-[150px]">Compressed JPG format recommended</p>
            </button>
          )}
        </div>
      </div>

      {/* UPI Details & Contacts Form */}
      <div className="md:col-span-2 space-y-4">
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-neutral-850 pb-3">
            <Smartphone className="w-5 h-5 text-red-500" />
            <h3 className="font-bold text-base text-white">Payment UPI credentials</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">UPI Account ID</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@paytm / upi_string"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">UPI Registered Merchant Name</label>
              <input
                type="text"
                value={upiName}
                onChange={(e) => setUpiName(e.target.value)}
                placeholder="Merchant Name"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-neutral-850 pb-3">
            <MessageCircle className="w-5 h-5 text-red-500" />
            <h3 className="font-bold text-base text-white">Contact & Support Options</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">WhatsApp Number</label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+91 XXXXXXXXXX"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-neutral-400 font-semibold">Telegram Channel / Link</label>
              <input
                type="text"
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder="https://t.me/your_channel_or_bot"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-neutral-400 font-semibold">Support Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="support@nhbox.com"
                className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="w-full h-13 bg-gradient-to-r from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white font-bold rounded-xl text-sm tracking-wide shadow-lg shadow-red-950/40 cursor-pointer flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" /> Save Payment Settings
        </button>
      </div>
    </div>
  );
};
