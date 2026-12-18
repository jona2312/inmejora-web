import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { IA_LABEL } from '@/data/ambientes';

const ProjectModal = ({ isOpen, onClose, project }) => {
  if (!isOpen || !project) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 1 }}
          className="absolute inset-0 bg-black/90 backdrop-blur-md"
          onClick={onClose}
        />

        <motion.div
          initial={{ opacity: 1, scale: 1, y: 0 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 1, scale: 0.95, y: 20 }}
          className="relative bg-[#141414] border border-[#D4AF37]/30 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col md:flex-row"
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 p-2 bg-black/50 hover:bg-[#D4AF37] rounded-full text-white transition-colors"
          >
            <X size={20} />
          </button>

          {/* Image Section */}
          <div className="w-full md:w-1/2 h-64 md:h-auto relative">
            <img
              src={project.image}
              alt={`Idea de reforma de ${project.category.toLowerCase()} — visualización generada con IA`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-[#141414]/10 pointer-events-none" />
            <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm text-gray-200 text-[10px] font-medium px-2 py-1 rounded-full border border-white/10">
              {IA_LABEL}
            </div>
          </div>

          {/* Content Section */}
          <div className="w-full md:w-1/2 p-6 md:p-10 flex flex-col justify-center">
            <span className="text-[#D4AF37] text-sm font-bold uppercase tracking-wider mb-2">
              {project.category}
            </span>
            <h3 className="text-3xl font-bold text-white mb-4">Idea de reforma</h3>
            
            <p className="text-gray-300 leading-relaxed mb-8">
              {project.description}
            </p>

            <p className="text-gray-400 text-sm leading-relaxed mb-8">
              Es una imagen de referencia, no una obra realizada. El alcance, los materiales y los plazos se definen con la cotización de tu espacio.
            </p>

            <Link
              to="/presupuesto"
              onClick={onClose}
              className="w-full text-center bg-[#D4AF37] text-black font-bold py-3 rounded-xl hover:bg-[#fbbf24] transition-colors mb-3"
            >
              Cotizar esta reforma
            </Link>

            <button 
                onClick={onClose}
                className="w-full border border-white/20 text-white font-semibold py-3 rounded-xl hover:bg-white/10 transition-colors"
            >
                Cerrar
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ProjectModal;