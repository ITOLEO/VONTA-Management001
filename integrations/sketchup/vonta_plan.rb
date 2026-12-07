require 'sketchup.rb'

module VontaPlan
  def self.top(view)
    target = view.camera.target
    eye = target.offset(Z_AXIS, [view.camera.eye.distance(target), 1.m].max)
    view.camera = Sketchup::Camera.new(eye, target, Y_AXIS, false)
    view.zoom_extents
  end

  def self.export_png
    path = UI.savepanel('Export the visible floor plan for VONTA', nil, 'VONTA-plan.png')
    return unless path
    path += '.png' unless path.downcase.end_with?('.png')
    view = Sketchup.active_model.active_view
    camera = view.camera
    begin
      top(view)
      width = 2400
      height = (width * view.vpheight.to_f / view.vpwidth).round
      ok = view.write_image(filename: path, width: width, height: height, antialias: true, transparent: false)
      UI.messagebox(ok ? 'PNG saved. Upload it in VONTA and check the dimensions.' : 'Export failed. Check the destination.')
    rescue StandardError => e
      UI.messagebox(e.message)
    ensure
      view.camera = camera
    end
  end

  unless file_loaded?(__FILE__)
    menu = UI.menu('Extensions')
    menu.add_item('VONTA — Prepare plan for AutoCAD') { top(Sketchup.active_model.active_view) }
    menu.add_item('VONTA — Export visible plan PNG') { export_png }
    file_loaded(__FILE__)
  end
end
